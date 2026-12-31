/**
 * iPAS 淨零碳中級 1,090 題安全分批匯入器 (gas_batch_importer.gs)
 * 綁定試算表：1EUeiiccXBjxQnsG4Qo4h2cD7o0sNqJHVbh_bVFL6ISc
 *
 * 設計重點：
 * 1. 所有全域常數與函式皆採 GC_IMP_ / gc 前綴，可直接與 gas_backend.gs 並存於同一 Apps Script 專案零衝突。
 * 2. 寫入正式分頁「IPAS中級」前，強制檢查並建立「系統備份快照」。
 * 3. 每批嚴格限制 <= 25 題，並強制 setNumberFormat('@') 純文字儲存與防公式注入（去除開頭 =,+,-,@）。
 * 4. 嚴格對齊「IPAS中級」18 欄欄位，並執行 ID 去重與 2-gram Jaccard (< 70%) 雙重防呆。
 * 5. 支援兩種執行路徑：
 *    (A) 透過 gas_backend.gs 的 doPost 掛接 gcHandleBatchPost(payload) 由外層 Termux 分批 POST
 *    (B) 直接於 Apps Script 編輯器執行 gcImportDriveFolderResumable()（自動 240 秒安全時間窗續傳，防 6 分鐘逾時）
 *
 * [使用前設定]
 * - 路徑 A（HTTP POST）：於 Apps Script「專案設定 -> 指令碼屬性」新增 GC_IMPORT_TOKEN（自訂密鑰，勿寫死於程式碼），
 *   並於 gas_backend.gs 的 doPost 內加入：
 *   if (payload.action === 'createBackup' || payload.action === 'importBatch25' || payload.action === 'auditCounts') {
 *     return jsonResponse_(gcHandleBatchPost(payload));
 *   }
 * - 路徑 B（Drive 直接匯入）：將 output_batches/ 資料夾上傳 Google Drive，於指令碼屬性設定 GC_BATCH_FOLDER_ID，
 *   先執行 gcCreateBackupSnapshot()，再執行 gcImportDriveFolderResumable() 直到回報 completed: true。
 */

var GC_IMP_SPREADSHEET_ID = '1EUeiiccXBjxQnsG4Qo4h2cD7o0sNqJHVbh_bVFL6ISc';
var GC_IMP_TARGET_SHEET = 'IPAS中級';
var GC_IMP_BACKUP_SHEET = '系統備份快照';
var GC_IMP_MAX_BATCH_SIZE = 25;
var GC_IMP_JACCARD_LIMIT = 0.70;
var GC_IMP_TIME_BUDGET_MS = 240000; // 4 分鐘軟上限（預留安全緩衝防 GAS 6 分鐘逾時）

var GC_IMP_HEADERS_18 = [
  'ID', '單元', '難度', '題目',
  '選項 A', '選項 B', '選項 C', '選項 D',
  '正確答案', '解析', '建立日期', '出處依據',
  '題型', '備註', '題型_停用', '時效至',
  '子題型', '來源段落ID'
];

/**
 * 內部備份實作（不自行取鎖，供外部已持鎖函式安全呼叫）
 */
function gcCreateBackupSnapshotNoLock_() {
  var ss = SpreadsheetApp.openById(GC_IMP_SPREADSHEET_ID);
  var src = ss.getSheetByName(GC_IMP_TARGET_SHEET);
  if (!src) {
    throw new Error('找不到來源分頁：' + GC_IMP_TARGET_SHEET);
  }

  var ts = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
  var backup = ss.getSheetByName(GC_IMP_BACKUP_SHEET);
  if (!backup) {
    backup = ss.insertSheet(GC_IMP_BACKUP_SHEET);
  } else {
    backup.clearContents();
  }

  var lastRow = src.getLastRow();
  var lastCol = Math.max(src.getLastColumn(), GC_IMP_HEADERS_18.length);
  if (lastRow > 0) {
    var data = src.getRange(1, 1, lastRow, lastCol).getDisplayValues();
    var dstRange = backup.getRange(1, 1, lastRow, lastCol);
    dstRange.setNumberFormat('@');
    dstRange.setValues(data);
  }
  SpreadsheetApp.flush();

  var props = PropertiesService.getScriptProperties();
  props.setProperty('GC_LAST_BACKUP_AT', ts);
  props.setProperty('GC_LAST_BACKUP_ROWS', String(lastRow));

  return {
    ok: true,
    backupSheet: GC_IMP_BACKUP_SHEET,
    copiedRows: lastRow,
    backupAt: ts
  };
}

/**
 * 步驟 1：建立「系統備份快照」（寫入正式題庫前必跑）
 */
function gcCreateBackupSnapshot() {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    return gcCreateBackupSnapshotNoLock_();
  } finally {
    lock.releaseLock();
  }
}

/**
 * 防公式注入與純文字淨化（避免開頭 =,+,-,@ 觸發 #NUM! / #ERROR!）
 */
function gcSanitizeCellText_(val) {
  var s = String(val === null || val === undefined ? '' : val).trim();
  while (s.length > 0 && /^[=+\-@\t\r]/.test(s)) {
    s = s.slice(1).trim();
  }
  return s;
}

function gcBigrams_(text) {
  var clean = String(text || '').replace(/[\s，。、；：（）()「」『』！？,.!?:;—\-｜/]+/g, '');
  var set = {};
  if (clean.length < 2) {
    if (clean) set[clean] = true;
    return set;
  }
  for (var i = 0; i < clean.length - 1; i++) {
    set[clean.slice(i, i + 2)] = true;
  }
  return set;
}

function gcJaccard2Gram_(setA, setB) {
  var keysA = Object.keys(setA);
  var keysB = Object.keys(setB);
  if (keysA.length === 0 && keysB.length === 0) return 0;
  var inter = 0;
  for (var i = 0; i < keysA.length; i++) {
    if (setB[keysA[i]]) inter++;
  }
  if (inter === 0) return 0;
  return inter / (keysA.length + keysB.length - inter);
}

/**
 * 將單批（<= 25 題）寫入「IPAS中級」分頁（純文字 + ID/Jaccard 去重 + 回讀驗證）
 */
function gcImportBatch25_(rows, batchName) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return { ok: false, error: 'rows 不可為空' };
  }
  if (rows.length > GC_IMP_MAX_BATCH_SIZE) {
    return { ok: false, error: '單批題數不可超過 ' + GC_IMP_MAX_BATCH_SIZE + ' 題，實收 ' + rows.length };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var ss = SpreadsheetApp.openById(GC_IMP_SPREADSHEET_ID);
    var backup = ss.getSheetByName(GC_IMP_BACKUP_SHEET);
    if (!backup || backup.getLastRow() < 2) {
      gcCreateBackupSnapshotNoLock_();
    }

    var sheet = ss.getSheetByName(GC_IMP_TARGET_SHEET);
    if (!sheet) {
      throw new Error('找不到目標分頁：' + GC_IMP_TARGET_SHEET);
    }

    var lastRow = sheet.getLastRow();
    var existingIds = {};
    var existingBigramList = [];

    if (lastRow >= 2) {
      var existingVals = sheet.getRange(2, 1, lastRow - 1, 4).getDisplayValues();
      for (var i = 0; i < existingVals.length; i++) {
        var eid = String(existingVals[i][0] || '').trim();
        var eq = String(existingVals[i][3] || '').trim();
        if (eid) existingIds[eid] = true;
        if (eq) existingBigramList.push(gcBigrams_(eq));
      }
    }

    var toWrite = [];
    var skippedReasons = [];

    for (var rIdx = 0; rIdx < rows.length; rIdx++) {
      var item = rows[rIdx];
      var qid = gcSanitizeCellText_(item['ID']);
      var qText = gcSanitizeCellText_(item['題目']);
      if (!qid || !qText) {
        skippedReasons.push('row#' + rIdx + ':missing_id_or_question');
        continue;
      }
      if (existingIds[qid]) {
        skippedReasons.push(qid + ':duplicate_id');
        continue;
      }

      var candBg = gcBigrams_(qText);
      var dupSim = 0;
      for (var b = 0; b < existingBigramList.length; b++) {
        var sim = gcJaccard2Gram_(candBg, existingBigramList[b]);
        if (sim > dupSim) dupSim = sim;
        if (dupSim >= GC_IMP_JACCARD_LIMIT) break;
      }
      if (dupSim >= GC_IMP_JACCARD_LIMIT) {
        skippedReasons.push(qid + ':jaccard_' + dupSim.toFixed(2));
        continue;
      }

      var row18 = [];
      for (var c = 0; c < GC_IMP_HEADERS_18.length; c++) {
        var colName = GC_IMP_HEADERS_18[c];
        row18.push(gcSanitizeCellText_(item[colName]));
      }
      toWrite.push(row18);
      existingIds[qid] = true;
      existingBigramList.push(candBg);
    }

    var startRow = Math.max(2, sheet.getLastRow() + 1);
    var verifiedCount = 0;
    if (toWrite.length > 0) {
      var range = sheet.getRange(startRow, 1, toWrite.length, GC_IMP_HEADERS_18.length);
      range.setNumberFormat('@'); // 強制純文字儲存防公式注入與 #NUM!
      range.setValues(toWrite);
      SpreadsheetApp.flush();

      // 回讀驗證第一列與最後一列 ID
      var readBack = sheet.getRange(startRow, 1, toWrite.length, 1).getDisplayValues();
      for (var v = 0; v < readBack.length; v++) {
        if (readBack[v][0] === toWrite[v][0]) verifiedCount++;
      }
    }

    return {
      ok: true,
      batchName: batchName || 'unnamed',
      startRow: startRow,
      written: toWrite.length,
      verified: verifiedCount,
      skipped: skippedReasons.length,
      skippedDetails: skippedReasons.slice(0, 10)
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * 供 gas_backend.gs 的 doPost 掛接之統一入口（具 ScriptProperties Token 驗證）
 */
function gcHandleBatchPost(payload) {
  var expectedToken = PropertiesService.getScriptProperties().getProperty('GC_IMPORT_TOKEN') || '';
  if (!expectedToken) {
    return { ok: false, error: '請先於 Apps Script 指令碼屬性設定 GC_IMPORT_TOKEN' };
  }
  if (!payload || String(payload.token || '') !== expectedToken) {
    return { ok: false, error: 'Unauthorized: GC_IMPORT_TOKEN 驗證失敗' };
  }

  if (payload.action === 'createBackup') {
    return gcCreateBackupSnapshot();
  }
  if (payload.action === 'importBatch25') {
    return gcImportBatch25_(payload.rows, payload.batchName);
  }
  if (payload.action === 'auditCounts') {
    return gcAuditModuleCounts();
  }
  return { ok: false, error: 'Unsupported GC action: ' + payload.action };
}

/**
 * 路徑 B：直接從 Google Drive 資料夾分批匯入（具 240 秒時間窗自動斷點續傳）
 */
function gcImportDriveFolderResumable() {
  var props = PropertiesService.getScriptProperties();
  var folderId = props.getProperty('GC_BATCH_FOLDER_ID');
  if (!folderId) {
    throw new Error('請先於指令碼屬性設定 GC_BATCH_FOLDER_ID（放入 output_batches/*.json 之資料夾 ID）');
  }

  var doneMap = JSON.parse(props.getProperty('GC_DONE_BATCHES') || '{}');
  var folder = DriveApp.getFolderById(folderId);
  var filesIter = folder.getFiles();
  var files = [];
  while (filesIter.hasNext()) {
    var f = filesIter.next();
    if (/^batch_\d+_M\d{2}\.json$/.test(f.getName())) {
      files.push(f);
    }
  }
  files.sort(function (a, b) {
    return a.getName().localeCompare(b.getName());
  });

  if (Object.keys(doneMap).length === 0) {
    gcCreateBackupSnapshot();
  }

  var t0 = Date.now();
  var processedNow = 0;
  var totalWrittenNow = 0;

  for (var i = 0; i < files.length; i++) {
    var fname = files[i].getName();
    if (doneMap[fname]) continue;
    if (Date.now() - t0 > GC_IMP_TIME_BUDGET_MS) {
      Logger.log('[PAUSE] 達 4 分鐘安全時間窗，請再次執行 gcImportDriveFolderResumable() 續傳。');
      return {
        ok: true,
        completed: false,
        processedNow: processedNow,
        totalWrittenNow: totalWrittenNow,
        doneCount: Object.keys(doneMap).length,
        totalFiles: files.length
      };
    }

    var rows = JSON.parse(files[i].getBlob().getDataAsString('UTF-8'));
    var res = gcImportBatch25_(rows, fname);
    if (!res.ok) {
      throw new Error('匯入 ' + fname + ' 失敗：' + JSON.stringify(res));
    }
    doneMap[fname] = { written: res.written, skipped: res.skipped, at: new Date().toISOString() };
    props.setProperty('GC_DONE_BATCHES', JSON.stringify(doneMap));
    processedNow++;
    totalWrittenNow += res.written;
    Utilities.sleep(300);
  }

  var audit = gcAuditModuleCounts();
  Logger.log('[DONE] 全數批次匯入完成：' + JSON.stringify(audit));
  return {
    ok: true,
    completed: true,
    processedNow: processedNow,
    totalWrittenNow: totalWrittenNow,
    audit: audit
  };
}

/**
 * 稽核 M01–M12 最終題數對帳表（複用 gas_backend.gs 之 getAllCategorized_）
 */
function gcAuditModuleCounts() {
  var data = (typeof getAllCategorized_ === 'function') ? getAllCategorized_() : null;
  if (!data) {
    return { ok: false, error: '找不到 gas_backend.gs 的 getAllCategorized_()，請確認兩檔同屬一個專案' };
  }
  var allPass = true;
  var summary = {};
  for (var m = 1; m <= 12; m++) {
    var mid = 'M' + (m < 10 ? '0' + m : m);
    var cnt = Number(data.byModuleCounts[mid] || 0);
    summary[mid] = { count: cnt, pass: cnt >= 150 };
    if (cnt < 150) allPass = false;
  }
  return {
    ok: true,
    allModulesAtLeast150: allPass,
    totalQuestions: data.counts.total,
    ipasCount: data.counts.ipas,
    ipmvpCount: data.counts.ipmvp,
    byModule: summary
  };
}
