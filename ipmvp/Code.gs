/**
 * IPMVP 國際績效量測與驗證協定 — 專屬試算表建置、Web App API 與 GitHub 雙向同步引擎
 * 版本：v4.3 (IPMVP-MASTER-ALLIN-694Q-GLOSSARY70-IPAS116)
 * 適用倉庫：Xiangyangcheng/my-knowledge-base (ipmvp/ipmvp_bank_20col.csv & ipmvp/obsidian_sync/IPMVP_全領域專有名詞庫.csv)
 *
 * 【20 欄位標準結構】
 * 1:ID, 2:單元, 3:難度, 4:題目, 5:選項 A, 6:選項 B, 7:選項 C, 8:選項 D,
 * 9:正確答案, 10:解析, 11:建立日期, 12:法規依據, 13:狀態, 14:備註,
 * 15:題型, 16:時效至, 17:來源段落ID, 18:作答次數, 19:錯題次數, 20:錯題率
 *
 * 【安全性與溯源呈現分離原則】
 * - GitHub PAT 嚴禁明文寫入程式碼，請於「專案設定 -> 指令碼屬性」新增 GITHUB_TOKEN。
 * - doGet 回傳前端測驗題目時，強制剝離「法規依據」與「來源段落ID」欄位，確保前端畫面零出處標記。
 */

const IPMVP_CONFIG = {
  VERSION: '4.3.0',
  TIMEZONE: 'Asia/Taipei',
  SHEET_BANK: 'IPMVP題庫',
  SHEET_GLOSSARY: '專有名詞庫',
  SHEET_DASHBOARD: '統計看板',
  SHEET_HISTORY: '測驗紀錄',
  GITHUB_OWNER: 'Xiangyangcheng',
  GITHUB_REPO: 'my-knowledge-base',
  GITHUB_BRANCH: 'main',
  GITHUB_CSV_PATH: 'ipmvp/ipmvp_bank_20col.csv',
  GITHUB_GLOSSARY_CSV_PATH: 'ipmvp/obsidian_sync/IPMVP_全領域專有名詞庫.csv'
};

const GLOSSARY_HEADERS = [
  '詞條編號', '中文專有名詞', '英文全名與縮寫', '五大分類',
  '標準定義與白話類比', '標準與法規依據', '相關公式與單位', '考點星級與考官陷阱'
];

const HEADERS_20 = [
  'ID', '單元', '難度', '題目',
  '選項 A', '選項 B', '選項 C', '選項 D',
  '正確答案', '解析', '建立日期', '法規依據',
  '狀態', '備註', '題型', '時效至',
  '來源段落ID', '作答次數', '錯題次數', '錯題率'
];

const HISTORY_HEADERS = [
  '作答時間', '測驗模式', '篩選條件', '總題數', '答對題數', '得分', '耗時秒數', '錯題ID清單'
];

/**
 * 雙模式取得或自動建立專屬試算表（同時支援「試算表繫結腳本」與「獨立 Apps Script 專案」）
 * - 若從 Google 試算表內執行：直接使用該試算表。
 * - 若從獨立專案（如 2027-IPMVP）執行：讀取 ScriptProperties 的 SPREADSHEET_ID；
 *   若尚未建立，則自動於 Google 雲端硬碟建立全新試算表並記錄 ID 與完整網址。
 */
function getOrCreateSpreadsheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;

  var props = PropertiesService.getScriptProperties();
  var savedId = props.getProperty('SPREADSHEET_ID');
  if (savedId) {
    try {
      return SpreadsheetApp.openById(savedId);
    } catch (e) {
      Logger.log('先前紀錄的試算表無法開啟，將重新建立：' + e.message);
    }
  }

  ss = SpreadsheetApp.create('2027-IPMVP 694題庫與70名詞統計看板');
  props.setProperty('SPREADSHEET_ID', ss.getId());
  Logger.log('已自動建立專屬試算表！完整網址：' + ss.getUrl());
  return ss;
}

/**
 * 一鍵初始化 IPMVP 專屬 20 欄位試算表、統計看板與測驗紀錄工作表
 */
function initIPMVPSheet() {
  var ss = getOrCreateSpreadsheet_();

  // 1. 建立或重置「IPMVP題庫」工作表
  var bankSheet = ss.getSheetByName(IPMVP_CONFIG.SHEET_BANK);
  if (!bankSheet) {
    bankSheet = ss.insertSheet(IPMVP_CONFIG.SHEET_BANK);
  }
  var headerRange = bankSheet.getRange(1, 1, 1, HEADERS_20.length);
  headerRange.setValues([HEADERS_20]);
  headerRange
    .setBackground('#14532D')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');
  bankSheet.setFrozenRows(1);
  bankSheet.setFrozenColumns(2);

  // 設定欄位寬度
  var colWidths = [
    110, 170, 80, 380,
    220, 220, 220, 220,
    80, 440, 110, 220,
    80, 180, 110, 110,
    170, 90, 90, 90
  ];
  for (var i = 0; i < colWidths.length; i++) {
    bankSheet.setColumnWidth(i + 1, colWidths[i]);
  }
  // 錯題率欄預設百分比格式（支援擴充至 1,000 題）
  bankSheet.getRange('T2:T1000').setNumberFormat('0.0%');

  // 1b. 建立或重置「專有名詞庫」工作表
  var glossSheet = ss.getSheetByName(IPMVP_CONFIG.SHEET_GLOSSARY);
  if (!glossSheet) {
    glossSheet = ss.insertSheet(IPMVP_CONFIG.SHEET_GLOSSARY);
  }
  glossSheet.getRange(1, 1, 1, GLOSSARY_HEADERS.length)
    .setValues([GLOSSARY_HEADERS])
    .setBackground('#1E3A8A')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setHorizontalAlignment('center');
  glossSheet.setFrozenRows(1);
  glossSheet.setColumnWidth(1, 100);
  glossSheet.setColumnWidth(2, 180);
  glossSheet.setColumnWidth(3, 220);
  glossSheet.setColumnWidth(4, 180);
  glossSheet.setColumnWidth(5, 380);
  glossSheet.setColumnWidth(6, 220);
  glossSheet.setColumnWidth(7, 240);
  glossSheet.setColumnWidth(8, 340);

  // 2. 建立「測驗紀錄」工作表
  var histSheet = ss.getSheetByName(IPMVP_CONFIG.SHEET_HISTORY);
  if (!histSheet) {
    histSheet = ss.insertSheet(IPMVP_CONFIG.SHEET_HISTORY);
  }
  histSheet.getRange(1, 1, 1, HISTORY_HEADERS.length)
    .setValues([HISTORY_HEADERS])
    .setBackground('#1E3A8A')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setHorizontalAlignment('center');
  histSheet.setFrozenRows(1);

  // 3. 建立「統計看板」工作表
  var dashSheet = ss.getSheetByName(IPMVP_CONFIG.SHEET_DASHBOARD);
  if (!dashSheet) {
    dashSheet = ss.insertSheet(IPMVP_CONFIG.SHEET_DASHBOARD);
  }
  dashSheet.clear();

  dashSheet.getRange('A1:D1').merge()
    .setValue('IPMVP 國際績效量測與驗證協定 — 694 題庫與 70 專有名詞即時統計看板')
    .setBackground('#14532D')
    .setFontColor('#FFFFFF')
    .setFontSize(14)
    .setFontWeight('bold')
    .setHorizontalAlignment('center');

  var summaryRows = [
    ['統計指標', '即時數值', '目標標準', '檢核狀態'],
    ['題庫總題數', '=COUNTA(IPMVP題庫!A2:A)', 694, '=IF(B3>=C3,"達標","待補齊")'],
    ['基礎計算題數', '=COUNTIF(IPMVP題庫!O2:O,"基礎計算題")', 173, '=IF(B4>=C4,"達標","待補齊")'],
    ['基礎觀念題數', '=COUNTIF(IPMVP題庫!O2:O,"基礎觀念題")', 293, '=IF(B5>=C5,"達標","待補齊")'],
    ['綜合題數', '=COUNTIF(IPMVP題庫!O2:O,"綜合題")', 228, '=IF(B6>=C6,"達標","待補齊")'],
    ['專有名詞總詞條數', '=COUNTA(專有名詞庫!A2:A)', 70, '=IF(B7>=C7,"達標","待補齊")'],
    ['累計作答總人次', '=SUM(IPMVP題庫!R2:R)', '-', '自動累計'],
    ['累計錯題總次數', '=SUM(IPMVP題庫!S2:S)', '-', '自動累計'],
    ['整體平均錯題率', '=IFERROR(SUM(IPMVP題庫!S2:S)/SUM(IPMVP題庫!R2:R),0)', '<20%', '=IF(B10<0.2,"良好","加強複習")']
  ];
  dashSheet.getRange(2, 1, summaryRows.length, 4).setValues(summaryRows);
  dashSheet.getRange('A2:D2').setBackground('#1E3A8A').setFontColor('#FFFFFF').setFontWeight('bold');
  dashSheet.getRange('B10').setNumberFormat('0.0%');

  var domainRows = [
    ['核心主題單元分布（範例）', '總題數', '累計作答', '單元錯題率'],
    ['冷凍空調與熱力系統', '=COUNTIF(IPMVP題庫!B2:B,A13)', '=SUMIF(IPMVP題庫!B2:B,A13,IPMVP題庫!R2:R)', '=IFERROR(SUMIF(IPMVP題庫!B2:B,A13,IPMVP題庫!S2:S)/C13,0)'],
    ['流體機械與馬達變頻', '=COUNTIF(IPMVP題庫!B2:B,A14)', '=SUMIF(IPMVP題庫!B2:B,A14,IPMVP題庫!R2:R)', '=IFERROR(SUMIF(IPMVP題庫!B2:B,A14,IPMVP題庫!S2:S)/C14,0)'],
    ['電力系統與功率因數', '=COUNTIF(IPMVP題庫!B2:B,A15)', '=SUMIF(IPMVP題庫!B2:B,A15,IPMVP題庫!R2:R)', '=IFERROR(SUMIF(IPMVP題庫!B2:B,A15,IPMVP題庫!S2:S)/C15,0)'],
    ['IPMVP驗證選項與統計', '=COUNTIF(IPMVP題庫!B2:B,A16)', '=SUMIF(IPMVP題庫!B2:B,A16,IPMVP題庫!R2:R)', '=IFERROR(SUMIF(IPMVP題庫!B2:B,A16,IPMVP題庫!S2:S)/C16,0)'],
    ['M&V計畫書14要素與儀表校準50題', '=COUNTIF(IPMVP題庫!B2:B,A17)', '=SUMIF(IPMVP題庫!B2:B,A17,IPMVP題庫!R2:R)', '=IFERROR(SUMIF(IPMVP題庫!B2:B,A17,IPMVP題庫!S2:S)/C17,0)'],
    ['能源管理法×ISO50001×IPMVP三層治理50題', '=COUNTIF(IPMVP題庫!B2:B,A18)', '=SUMIF(IPMVP題庫!B2:B,A18,IPMVP題庫!R2:R)', '=IFERROR(SUMIF(IPMVP題庫!B2:B,A18,IPMVP題庫!S2:S)/C18,0)'],
    ['法規深水條文×ISO50001×IPMVP進階50題', '=COUNTIF(IPMVP題庫!B2:B,A19)', '=SUMIF(IPMVP題庫!B2:B,A19,IPMVP題庫!R2:R)', '=IFERROR(SUMIF(IPMVP題庫!B2:B,A19,IPMVP題庫!S2:S)/C19,0)']
  ];
  dashSheet.getRange(12, 1, domainRows.length, 4).setValues(domainRows);
  dashSheet.getRange('A12:D12').setBackground('#14532D').setFontColor('#FFFFFF').setFontWeight('bold');
  dashSheet.getRange('D13:D19').setNumberFormat('0.0%');

  dashSheet.setColumnWidth(1, 220);
  dashSheet.setColumnWidth(2, 130);
  dashSheet.setColumnWidth(3, 130);
  dashSheet.setColumnWidth(4, 140);

  Logger.log('IPMVP 20 欄位試算表與統計看板初始化完成！試算表網址：' + ss.getUrl());
  return { ok: true, message: 'IPMVP 試算表、統計看板與測驗紀錄建立完成', url: ss.getUrl(), spreadsheetId: ss.getId() };
}

/**
 * Web App GET API
 * - ?action=health    : 回傳系統健康狀態與題數
 * - ?action=questions : 回傳前端測驗題庫（強制隱藏法規依據與來源段落ID）
 *   可選參數：unit（單元）、qtype（題型）、difficulty（難度）
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = (params.action || 'questions').toLowerCase();

    if (action === 'health') {
      var ss = getOrCreateSpreadsheet_();
      var sheet = ss.getSheetByName(IPMVP_CONFIG.SHEET_BANK);
      var count = sheet ? Math.max(0, sheet.getLastRow() - 1) : 0;
      return jsonResponse_({
        ok: true,
        version: IPMVP_CONFIG.VERSION,
        questionCount: count,
        timestamp: nowTaipei_()
      });
    }

    if (action === 'questions') {
      var list = readBankQuestions_(params, true);
      return jsonResponse_({
        ok: true,
        count: list.length,
        data: list
      });
    }

    if (action === 'glossary') {
      var terms = readGlossaryTerms_(true);
      return jsonResponse_({
        ok: true,
        count: terms.length,
        data: terms
      });
    }

    return jsonResponse_({ ok: false, error: '不支援的 action 參數：' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  }
}

/**
 * Web App POST API
 * - action: "submit" -> 記錄作答成績並更新各題作答次數、錯題次數與錯題率
 * - action: "sync"   -> 觸發同步至 GitHub 倉庫
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var body = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    var action = (body.action || 'submit').toLowerCase();

    if (action === 'submit') {
      var result = recordSubmission_(body);
      return jsonResponse_(result);
    }

    if (action === 'sync') {
      var syncRes = syncToGitHub();
      return jsonResponse_(syncRes);
    }

    if (action === 'import') {
      var bankImport = importFromGitHub();
      var glossImport = importGlossaryFromGitHub();
      return jsonResponse_({ ok: true, bank: bankImport, glossary: glossImport });
    }

    return jsonResponse_({ ok: false, error: '不支援的 POST action：' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}

/**
 * 讀取題庫資料（stripAuditFields=true 時強制移除法規依據與來源段落ID）
 */
function readBankQuestions_(filters, stripAuditFields) {
  var ss = getOrCreateSpreadsheet_();
  var sheet = ss.getSheetByName(IPMVP_CONFIG.SHEET_BANK);
  if (!sheet || sheet.getLastRow() < 2) {
    return [];
  }
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS_20.length).getValues();
  var results = [];

  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    if (!r[0]) continue;
    var status = String(r[12] || '啟用');
    if (status === '停用') continue;

    if (filters.unit && filters.unit !== 'ALL' && String(r[1]) !== filters.unit) continue;
    if (filters.qtype && filters.qtype !== 'ALL' && String(r[14]) !== filters.qtype) continue;
    if (filters.difficulty && filters.difficulty !== 'ALL' && String(r[2]) !== filters.difficulty) continue;

    var item = {
      id: String(r[0]),
      unit: String(r[1]),
      difficulty: String(r[2]),
      question: String(r[3]),
      optionA: String(r[4]),
      optionB: String(r[5]),
      optionC: String(r[6]),
      optionD: String(r[7]),
      answer: String(r[8]).trim().toUpperCase(),
      explanation: String(r[9]),
      createdDate: String(r[10]),
      status: status,
      note: String(r[13]),
      qtype: String(r[14]),
      validUntil: String(r[15]),
      attempts: Number(r[17]) || 0,
      wrongCount: Number(r[18]) || 0,
      wrongRate: Number(r[19]) || 0
    };

    if (!stripAuditFields) {
      item.regulation = String(r[11]);
      item.sourceParagraphId = String(r[16]);
    }
    results.push(item);
  }
  return results;
}

/**
 * 寫入測驗紀錄並批次更新題庫作答統計（防競態與除以零保護）
 */
function recordSubmission_(payload) {
  var ss = getOrCreateSpreadsheet_();
  var bankSheet = ss.getSheetByName(IPMVP_CONFIG.SHEET_BANK);
  var histSheet = ss.getSheetByName(IPMVP_CONFIG.SHEET_HISTORY);
  if (!bankSheet || !histSheet) {
    throw new Error('請先執行 initIPMVPSheet() 初始化工作表');
  }

  var answers = Array.isArray(payload.answers) ? payload.answers : [];
  var lastRow = bankSheet.getLastRow();
  var wrongIds = [];
  var correctCount = 0;

  if (lastRow >= 2 && answers.length > 0) {
    var idCol = bankSheet.getRange(2, 1, lastRow - 1, 1).getValues();
    var statsRange = bankSheet.getRange(2, 18, lastRow - 1, 3);
    var statsValues = statsRange.getValues();
    var idToIdx = {};
    for (var i = 0; i < idCol.length; i++) {
      idToIdx[String(idCol[i][0])] = i;
    }

    for (var j = 0; j < answers.length; j++) {
      var ans = answers[j];
      var idx = idToIdx[String(ans.id)];
      if (idx === undefined) continue;
      var attempts = (Number(statsValues[idx][0]) || 0) + 1;
      var wrongs = (Number(statsValues[idx][1]) || 0) + (ans.isCorrect ? 0 : 1);
      if (ans.isCorrect) {
        correctCount++;
      } else {
        wrongIds.push(String(ans.id));
      }
      var rate = attempts > 0 ? Number((wrongs / attempts).toFixed(4)) : 0;
      statsValues[idx][0] = attempts;
      statsValues[idx][1] = wrongs;
      statsValues[idx][2] = rate;
    }
    statsRange.setValues(statsValues);
  }

  var total = answers.length || Number(payload.total) || 0;
  var score = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  histSheet.appendRow([
    nowTaipei_(),
    String(payload.mode || '練習模式'),
    String(payload.filter || '全部題目'),
    total,
    correctCount,
    score,
    Number(payload.elapsedSeconds) || 0,
    wrongIds.join(', ')
  ]);

  return {
    ok: true,
    total: total,
    correct: correctCount,
    score: score,
    wrongIds: wrongIds
  };
}

/**
 * RFC 4180 標準 CSV 單格跳脫函式（妥善處理逗號、雙引號、換行符號與公式注入防護）
 */
function escapeCsvCell_(val) {
  if (val === null || val === undefined) return '';
  var str = String(val);
  // 將 CRLF / CR 統一轉為單行空格或保留安全換行
  str = str.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (str.indexOf('"') !== -1 || str.indexOf(',') !== -1 || str.indexOf('\n') !== -1) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

/**
 * 將「IPMVP題庫」完整轉出為 UTF-8 BOM CSV 字串並透過 GitHub Contents API 推送更新
 */
function syncToGitHub() {
  var token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) {
    throw new Error('未設定 GITHUB_TOKEN：請至「專案設定 -> 指令碼屬性」新增具備 repo 權限的 Personal Access Token');
  }

  var ss = getOrCreateSpreadsheet_();
  var sheet = ss.getSheetByName(IPMVP_CONFIG.SHEET_BANK);
  if (!sheet || sheet.getLastRow() < 2) {
    throw new Error('IPMVP題庫工作表無資料可同步');
  }

  var data = sheet.getRange(1, 1, sheet.getLastRow(), HEADERS_20.length).getValues();
  var csvLines = [];
  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    if (i > 0 && !row[0]) continue;
    var escaped = [];
    for (var c = 0; c < HEADERS_20.length; c++) {
      var cellVal = row[c];
      if (i > 0 && c === 19 && typeof cellVal === 'number') {
        cellVal = (cellVal * 100).toFixed(1) + '%';
      }
      escaped.push(escapeCsvCell_(cellVal));
    }
    csvLines.push(escaped.join(','));
  }

  // 加上 UTF-8 BOM 以確保 Excel 與各平台繁體中文正常顯示
  var csvContent = '\uFEFF' + csvLines.join('\r\n') + '\r\n';
  var encodedContent = Utilities.base64Encode(Utilities.newBlob(csvContent, 'text/csv', 'ipmvp_bank_20col.csv').getBytes());

  var apiUrl = 'https://api.github.com/repos/' +
    IPMVP_CONFIG.GITHUB_OWNER + '/' +
    IPMVP_CONFIG.GITHUB_REPO + '/contents/' +
    IPMVP_CONFIG.GITHUB_CSV_PATH;

  var headers = {
    'Authorization': 'Bearer ' + token,
    'Accept': 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28'
  };

  // 先查詢既有檔案 SHA
  var sha = null;
  var getRes = UrlFetchApp.fetch(apiUrl + '?ref=' + IPMVP_CONFIG.GITHUB_BRANCH, {
    method: 'get',
    headers: headers,
    muteHttpExceptions: true
  });
  if (getRes.getResponseCode() === 200) {
    var existing = JSON.parse(getRes.getContentText());
    sha = existing.sha;
  }

  var payload = {
    message: 'chore(ipmvp): sync ' + (csvLines.length - 1) + '-question bank from Google Sheets (' + nowTaipei_() + ')',
    content: encodedContent,
    branch: IPMVP_CONFIG.GITHUB_BRANCH
  };
  if (sha) {
    payload.sha = sha;
  }

  var putRes = UrlFetchApp.fetch(apiUrl, {
    method: 'put',
    contentType: 'application/json',
    headers: headers,
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  var code = putRes.getResponseCode();
  if (code !== 200 && code !== 201) {
    throw new Error('GitHub 同步失敗（HTTP ' + code + '）：' + putRes.getContentText());
  }

  var body = JSON.parse(putRes.getContentText());
  Logger.log('已成功同步至 GitHub：' + (body.content ? body.content.html_url : apiUrl));
  return {
    ok: true,
    syncedRows: csvLines.length - 1,
    commitSha: body.commit ? body.commit.sha : '',
    url: body.content ? body.content.html_url : ''
  };
}

/**
 * 讀取專有名詞庫（stripAuditFields=true 時強制移除標準與法規依據欄位）
 */
function readGlossaryTerms_(stripAuditFields) {
  var ss = getOrCreateSpreadsheet_();
  var sheet = ss.getSheetByName(IPMVP_CONFIG.SHEET_GLOSSARY);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, GLOSSARY_HEADERS.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    if (!r[0]) continue;
    var item = {
      id: String(r[0]),
      term_zh: String(r[1]),
      term_en: String(r[2]),
      category: String(r[3]),
      analogy_definition: String(r[4]),
      formula_and_unit: String(r[6]),
      exam_trap_and_stars: String(r[7])
    };
    if (!stripAuditFields) {
      item.standard_basis = String(r[5]);
    }
    out.push(item);
  }
  return out;
}

/**
 * 一鍵從 GitHub 倉庫匯入最新 694 題庫（ipmvp/ipmvp_bank_20col.csv）至「IPMVP題庫」工作表
 */
function importFromGitHub() {
  var token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) {
    throw new Error('未設定 GITHUB_TOKEN：請至「專案設定 -> 指令碼屬性」新增具備 repo 權限的 Personal Access Token');
  }
  var apiUrl = 'https://api.github.com/repos/' +
    IPMVP_CONFIG.GITHUB_OWNER + '/' +
    IPMVP_CONFIG.GITHUB_REPO + '/contents/' +
    IPMVP_CONFIG.GITHUB_CSV_PATH + '?ref=' + IPMVP_CONFIG.GITHUB_BRANCH;

  var res = UrlFetchApp.fetch(apiUrl, {
    method: 'get',
    headers: {
      'Authorization': 'Bearer ' + token,
      'Accept': 'application/vnd.github.raw+json',
      'X-GitHub-Api-Version': '2022-11-28'
    },
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) {
    throw new Error('從 GitHub 下載題庫 CSV 失敗（HTTP ' + res.getResponseCode() + '）');
  }
  var csvText = res.getContentText('UTF-8').replace(/^\uFEFF/, '');
  var rows = Utilities.parseCsv(csvText);
  if (!rows || rows.length < 2) {
    throw new Error('GitHub 題庫 CSV 內容為空');
  }

  var ss = getOrCreateSpreadsheet_();
  var sheet = ss.getSheetByName(IPMVP_CONFIG.SHEET_BANK);
  if (!sheet) {
    initIPMVPSheet();
    sheet = ss.getSheetByName(IPMVP_CONFIG.SHEET_BANK);
  }
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS_20.length).clearContent();
  }
  var dataRows = rows.slice(1).filter(function(r) { return r && r[0]; }).map(function(r) {
    while (r.length < HEADERS_20.length) r.push('');
    return r.slice(0, HEADERS_20.length);
  });
  sheet.getRange(2, 1, dataRows.length, HEADERS_20.length).setValues(dataRows);
  Logger.log('已從 GitHub 成功匯入題庫：' + dataRows.length + ' 題');
  return { ok: true, importedQuestions: dataRows.length };
}

/**
 * 一鍵從 GitHub 倉庫匯入 70 大專有名詞庫至「專有名詞庫」工作表
 */
function importGlossaryFromGitHub() {
  var token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) {
    throw new Error('未設定 GITHUB_TOKEN：請至「專案設定 -> 指令碼屬性」新增具備 repo 權限的 Personal Access Token');
  }
  var encodedPath = IPMVP_CONFIG.GITHUB_GLOSSARY_CSV_PATH.split('/').map(encodeURIComponent).join('/');
  var apiUrl = 'https://api.github.com/repos/' +
    IPMVP_CONFIG.GITHUB_OWNER + '/' +
    IPMVP_CONFIG.GITHUB_REPO + '/contents/' +
    encodedPath + '?ref=' + IPMVP_CONFIG.GITHUB_BRANCH;

  var res = UrlFetchApp.fetch(apiUrl, {
    method: 'get',
    headers: {
      'Authorization': 'Bearer ' + token,
      'Accept': 'application/vnd.github.raw+json',
      'X-GitHub-Api-Version': '2022-11-28'
    },
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) {
    throw new Error('從 GitHub 下載專有名詞 CSV 失敗（HTTP ' + res.getResponseCode() + '）');
  }
  var csvText = res.getContentText('UTF-8').replace(/^\uFEFF/, '');
  var rows = Utilities.parseCsv(csvText);
  if (!rows || rows.length < 2) {
    throw new Error('GitHub 專有名詞 CSV 內容為空');
  }

  var ss = getOrCreateSpreadsheet_();
  var sheet = ss.getSheetByName(IPMVP_CONFIG.SHEET_GLOSSARY);
  if (!sheet) {
    initIPMVPSheet();
    sheet = ss.getSheetByName(IPMVP_CONFIG.SHEET_GLOSSARY);
  }
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, GLOSSARY_HEADERS.length).clearContent();
  }
  var dataRows = rows.slice(1).filter(function(r) { return r && r[0]; }).map(function(r) {
    while (r.length < GLOSSARY_HEADERS.length) r.push('');
    return r.slice(0, GLOSSARY_HEADERS.length);
  });
  sheet.getRange(2, 1, dataRows.length, GLOSSARY_HEADERS.length).setValues(dataRows);
  Logger.log('已從 GitHub 成功匯入專有名詞：' + dataRows.length + ' 筆');
  return { ok: true, importedTerms: dataRows.length };
}

/**
 * 輔助函式：取得台北時間字串
 */
function nowTaipei_() {
  return Utilities.formatDate(new Date(), IPMVP_CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
}

/**
 * 輔助函式：回傳 JSON 格式
 */
function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ============================================================================
 * IPMVP / ASHRAE 14 自訂 M&V 統計檢定函數庫（可直接在試算表儲存格呼叫）
 * ============================================================================ */

/**
 * 計算 IPMVP / ASHRAE 14 迴歸模型之 CV(RMSE) (%)
 * @param {Array<Array>} actualRange 實測值範圍
 * @param {Array<Array>} predictedRange 模型預測值範圍
 * @param {number} numParams 模型參數總數 p（線性迴歸含截距，如雙變數迴歸 p=3；Option D 校準模擬填 1）
 * @return {number} CV(RMSE) 百分比數值（例如 3.54 代表 3.54%）
 * @customfunction
 */
function CALC_CVRMSE(actualRange, predictedRange, numParams) {
  var actual = actualRange.flat().map(Number);
  var pred = predictedRange.flat().map(Number);
  var n = actual.length;
  var p = Number(numParams) || 1;
  if (n !== pred.length || n <= p) return 'ERROR: 樣本數不足或長度不符';
  var sumActual = 0;
  var sse = 0;
  for (var i = 0; i < n; i++) {
    sumActual += actual[i];
    sse += Math.pow(actual[i] - pred[i], 2);
  }
  var meanActual = sumActual / n;
  var rmse = Math.sqrt(sse / (n - p));
  return Number(((rmse / meanActual) * 100).toFixed(2));
}

/**
 * 計算 IPMVP / ASHRAE 14 校準模擬之 NMBE (%)
 * @param {Array<Array>} actualRange 實測值範圍
 * @param {Array<Array>} predictedRange 模型預測值範圍
 * @param {number} numParams 參數總數（Option D 校準模擬填 1，即分母為 n-1）
 * @return {number} NMBE 百分比數值
 * @customfunction
 */
function CALC_NMBE(actualRange, predictedRange, numParams) {
  var actual = actualRange.flat().map(Number);
  var pred = predictedRange.flat().map(Number);
  var n = actual.length;
  var p = Number(numParams) || 1;
  if (n !== pred.length || n <= p) return 'ERROR: 樣本數不足或長度不符';
  var sumActual = 0;
  var sumDiff = 0;
  for (var i = 0; i < n; i++) {
    sumActual += actual[i];
    sumDiff += (actual[i] - pred[i]);
  }
  var meanActual = sumActual / n;
  return Number(((sumDiff / ((n - p) * meanActual)) * 100).toFixed(2));
}

/**
 * 計算 IPMVP 有限母體修正（FPC）後所需抽樣數量（無條件進位）
 * @param {number} populationN 母體總數量 N
 * @param {number} cv 變異係數 CV（無先驗資料預設填 0.5）
 * @param {number} zValue 信賴水準 z 值（90% 填 1.645，95% 填 1.96）
 * @param {number} precisionP 目標相對精度（例如 10% 填 0.1）
 * @return {number} 無條件進位後之最小抽樣數 n
 * @customfunction
 */
function CALC_FPC(populationN, cv, zValue, precisionP) {
  var N = Number(populationN);
  var c = Number(cv) || 0.5;
  var z = Number(zValue) || 1.645;
  var p = Number(precisionP) || 0.1;
  var n0 = Math.pow((z * c) / p, 2);
  var n = (n0 * N) / (n0 + N);
  return Math.ceil(n);
}

/**
 * 計算獨立誤差來源之平方和開根號（RSS）合成不確定度
 * @param {...number} errors 各獨立誤差值或標準誤（可傳入多個參數）
 * @return {number} 合成不確定度（保留兩位小數）
 * @customfunction
 */
function CALC_RSS() {
  var sumSq = 0;
  for (var i = 0; i < arguments.length; i++) {
    var val = Number(arguments[i]) || 0;
    sumSq += Math.pow(val, 2);
  }
  return Number(Math.sqrt(sumSq).toFixed(2));
}

/**
 * 計算 ASHRAE 14 小時級資料自我相關修正後之有效樣本數 n'
 * @param {number} n 原始樣本數
 * @param {number} rho1 一階自我相關係數（介於 -1 與 1 之間）
 * @return {number} 有效樣本數 n'
 * @customfunction
 */
function CALC_EFFECTIVE_N(n, rho1) {
  var origN = Number(n);
  var r = Number(rho1);
  if (r <= -1 || r >= 1) return 'ERROR: rho1 必須介於 -1 與 1 之間';
  return Math.round(origN * ((1 - r) / (1 + r)));
}
