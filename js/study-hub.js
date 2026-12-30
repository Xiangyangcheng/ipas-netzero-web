(function () {
  'use strict';

  var NOTEBOOK_URL = 'https://notebooklm.google.com/';
  var ANKIDROID_URL = 'https://play.google.com/store/apps/details?id=com.ichi2.anki';
  var STORAGE_MODE_KEY = 'ipas_studyhub_ipmvp_mode_v2';

  function getSavedMode() {
    try {
      var v = localStorage.getItem(STORAGE_MODE_KEY);
      return (v === 'A' || v === 'B') ? v : 'B';
    } catch (e) {
      return 'A';
    }
  }

  function saveMode(mode) {
    try {
      localStorage.setItem(STORAGE_MODE_KEY, mode);
    } catch (e) {}
  }

  function extractQuestions(payload) {
    if (Array.isArray(payload)) return payload;
    if (payload && Array.isArray(payload.questions)) return payload.questions;
    if (payload && Array.isArray(payload.items)) return payload.items;
    if (payload && payload.data && Array.isArray(payload.data.questions)) return payload.data.questions;
    return [];
  }

  function isIpmvpQuestion(q, mode) {
    var id = String((q && q.id) || '');
    var unit = String((q && q.unit) || '');
    if (/^IPMVP-/i.test(id)) return true;
    if (mode === 'B' && /IPMVP/i.test(unit)) return true;
    return false;
  }

  function escapeAnkiField(raw) {
    var s = raw === null || raw === undefined ? '' : String(raw);
    s = s.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    s = s.replace(/\t/g, ' ');
    s = s.replace(/\*\*/g, '').replace(/```/g, '');
    s = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    s = s.replace(/\n/g, '<br>');
    return s.trim();
  }

  function cleanTag(raw) {
    return String(raw || '').trim().replace(/\s+/g, '_').replace(/[^\w\u4e00-\u9fff-]/g, '');
  }

  function todayStamp() {
    var d = new Date();
    var y = String(d.getFullYear());
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + m + day;
  }

  function buildTsv(questions, modId, trackFilter, mode) {
    var rows = [];
    for (var i = 0; i < questions.length; i++) {
      var q = questions[i];
      var isIpmvp = isIpmvpQuestion(q, mode);
      if (trackFilter === 'ipmvp' && !isIpmvp) continue;
      if (trackFilter === 'ipas' && isIpmvp) continue;

      var deck = isIpmvp ? 'IPMVP專軌' : ('iPAS淨零中級::' + (q.moduleId || modId));
      var frontLines = ['[' + (q.id || '') + '] ' + (q.subject || '') + (q.unit ? '｜' + q.unit : ''), q.question || ''];
      if (q.options && typeof q.options === 'object') {
        ['A', 'B', 'C', 'D', 'E'].forEach(function (k) {
          if (q.options[k] !== undefined && String(q.options[k]).trim() !== '') {
            frontLines.push(k + '. ' + q.options[k]);
          }
        });
      }
      var backLines = ['正解：' + (q.answer || '')];
      if (q.explanation) backLines.push('解析：' + q.explanation);
      if (q.source) backLines.push('依據：' + q.source);

      var rawTags = [isIpmvp ? 'IPMVP' : 'iPAS', q.moduleId || modId, q.questionType || 'single', q.difficulty || ''];
      if (!isIpmvp && /IPMVP/i.test(String(q.unit || '') + ' ' + String(q.id || ''))) {
        rawTags.push('IPMVP跨概念');
      }
      var seen = {};
      var tags = [];
      for (var t = 0; t < rawTags.length; t++) {
        var ct = cleanTag(rawTags[t]);
        if (ct && !seen[ct]) {
          seen[ct] = true;
          tags.push(ct);
        }
      }

      rows.push([
        escapeAnkiField(deck),
        escapeAnkiField(frontLines.join('\n')),
        escapeAnkiField(backLines.join('\n')),
        tags.join(' ')
      ].join('\t'));
    }
    return rows;
  }

  function downloadTsv(filename, rows) {
    var header = '#separator:tab\n#html:true\n#deck column:1\n#tags column:4\n#columns:Deck\tFront\tBack\tTags\n';
    var blob = new Blob([header + rows.join('\n') + '\n'], { type: 'text/tab-separated-values;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 300);
  }

  function setStatus(el, msg, isError) {
    if (!el) return;
    el.textContent = msg;
    el.style.color = isError ? '#b91c1c' : '#0f766e';
  }

  function getWrongIdSet() {
    var parsed = null;
    try {
      if (window.SG && window.SG.ResilientStorage && typeof window.SG.ResilientStorage.getJson === 'function') {
        parsed = window.SG.ResilientStorage.getJson('ipas_netzero_v7_state', null);
      } else {
        parsed = JSON.parse(localStorage.getItem('ipas_netzero_v7_state') || 'null');
      }
    } catch (e) {}
    var arr = (parsed && Array.isArray(parsed.wrongQuestionIds)) ? parsed.wrongQuestionIds : [];
    var set = {};
    for (var i = 0; i < arr.length; i++) {
      var id = String(arr[i] || '').trim();
      if (id) set[id] = true;
    }
    return set;
  }

  function loadSequentialAndExport(scopeVal, mode, statusEl, btnEl) {
    var loader = window.IpasBankLoader;
    if (!loader || typeof loader.loadModule !== 'function') {
      setStatus(statusEl, '找不到 IpasBankLoader，請重新整理頁面後再試。', true);
      return;
    }

    var isWrong = (scopeVal === 'WRONG_IPAS' || scopeVal === 'WRONG_IPMVP');
    var wrongSet = isWrong ? getWrongIdSet() : null;
    if (isWrong && Object.keys(wrongSet).length === 0) {
      setStatus(statusEl, '目前本機尚無錯題紀錄（wrongQuestionIds 為空）。', true);
      return;
    }
    var trackFilter = (scopeVal === 'IPMVP' || scopeVal === 'WRONG_IPMVP') ? 'ipmvp' : 'ipas';
    var allIds = (loader.ALL_MODULE_IDS && loader.ALL_MODULE_IDS.length) ? loader.ALL_MODULE_IDS.slice() : ['M01','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12'];
    var mods = scopeVal === 'WRONG_IPAS'
      ? allIds
      : (trackFilter === 'ipmvp' ? (mode === 'B' ? ['M03', 'M04', 'M09'] : ['M03', 'M04']) : [scopeVal]);
    var collected = [];
    var idx = 0;

    if (btnEl) btnEl.disabled = true;
    setStatus(statusEl, '依序載入分片中（維持 LRU 上限為 ' + (loader.MAX_LRU_MODULES || 2) + '）...', false);

    function next() {
      if (idx >= mods.length) {
        if (collected.length === 0) {
          setStatus(statusEl, '所選範圍內無符合條件之題目。', true);
          if (btnEl) btnEl.disabled = false;
          return;
        }
        var fname = scopeVal === 'WRONG_IPMVP'
          ? ('anki_ipmvp_wrong_' + todayStamp() + '.tsv')
          : scopeVal === 'WRONG_IPAS'
            ? ('anki_ipas_wrong_' + todayStamp() + '.tsv')
            : scopeVal === 'IPMVP'
              ? ('anki_ipmvp_' + todayStamp() + '.tsv')
              : ('anki_ipas_' + scopeVal + '_' + todayStamp() + '.tsv');
        var label = trackFilter === 'ipmvp' ? 'IPMVP專軌' : ('iPAS淨零中級' + (scopeVal === 'WRONG_IPAS' ? '（僅錯題）' : '::' + scopeVal));
        downloadTsv(fname, collected);
        setStatus(statusEl, '已匯出 ' + collected.length + ' 張卡片至 ' + fname + '（' + label + '）。', false);
        if (btnEl) btnEl.disabled = false;
        return;
      }

      var modId = mods[idx++];
      Promise.resolve(loader.loadModule(modId)).then(function (payload) {
        var qs = extractQuestions(payload);
        if (isWrong) {
          qs = qs.filter(function (q) { return q && wrongSet[String(q.id || '').trim()]; });
        }
        var built = buildTsv(qs, modId, trackFilter, mode);
        for (var i = 0; i < built.length; i++) collected.push(built[i]);
        next();
      }).catch(function (err) {
        setStatus(statusEl, '載入模組 ' + modId + ' 失敗：' + (err && err.message ? err.message : '未知錯誤'), true);
        if (btnEl) btnEl.disabled = false;
      });
    }

    next();
  }

  function renderStudyHub() {
    var root = document.getElementById('study-hub-card');
    if (!root) return;

    var manifest = window.IPAS_MANIFEST || (window.IpasBankLoader && window.IpasBankLoader.getManifest && window.IpasBankLoader.getManifest()) || {};
    var modules = manifest.modules || {};
    var modIds = Object.keys(modules).sort();
    var savedMode = getSavedMode();

    var wrongCount = Object.keys(getWrongIdSet()).length;
    var optionsHtml = ''
      + '<option value="WRONG_IPAS">僅錯題｜iPAS 淨零中級（本機共 ' + wrongCount + ' 筆錯題，自動排除 IPMVP）</option>'
      + '<option value="WRONG_IPMVP">僅錯題｜IPMVP 專軌（自動排除 iPAS）</option>'
      + '<option value="IPMVP">IPMVP 專軌（全部，與 iPAS 嚴格隔離）</option>';
    for (var i = 0; i < modIds.length; i++) {
      var id = modIds[i];
      var cnt = modules[id] && typeof modules[id].count === 'number' ? modules[id].count : '?';
      var sel = id === 'M05' ? ' selected' : '';
      optionsHtml += '<option value="' + id + '"' + sel + '>iPAS 中級｜' + id + '（模組總數 ' + cnt + ' 題，匯出時自動排除 IPMVP 專軌）</option>';
    }

    root.style.cssText = 'background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:20px;box-shadow:0 1px 3px rgba(15,23,42,0.06);display:flex;flex-direction:column;gap:16px;box-sizing:border-box;width:100%;max-width:100%;overflow-wrap:break-word;word-break:break-word;';
    root.innerHTML =
      '<div>' +
        '<h3 style="margin:0;font-size:17px;font-weight:700;color:#0f172a;">備考資源整合與離線記憶工具</h3>' +
        '<p style="margin:4px 0 0;font-size:12px;color:#64748b;">零外部 CDN 靜態整合；考期與計算機規定請依官方最新公告為準。</p>' +
      '</div>' +

      '<div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;overflow-wrap:break-word;word-break:break-word;">' +
        '<div style="font-size:14px;font-weight:700;color:#115e59;">Gemini Notebook（原 NotebookLM）雙筆記本</div>' +
        '<div style="font-size:12px;color:#334155;line-height:1.5;">建議分別搭配「IPAS 淨零碳規劃管理師(中級)筆記本」與「IPMVP課程筆記本」產出語音摘要、心智圖與引文問答。</div>' +
        '<div style="font-size:11.5px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:6px 8px;">隱私提醒：僅將公開法規、官方教材與去識別化整理稿匯入雲端 AI 筆記本，勿上傳個資、客戶資料或原始檢測報告。</div>' +
        '<a href="' + NOTEBOOK_URL + '" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 16px;border-radius:10px;background:#0f766e;color:#ffffff;font-size:13px;font-weight:700;text-decoration:none;text-align:center;">開啟 Gemini Notebook（需連網）</a>' +
      '</div>' +

      '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:6px;overflow-wrap:break-word;word-break:break-word;">' +
        '<div style="font-size:14px;font-weight:700;color:#0f172a;">考科一高頻弱點公式速查</div>' +
        '<div style="font-size:12px;color:#334155;line-height:1.6;">' +
          '1. 冰水主機效率：性能係數 COP 等於 冷凍能力（千瓦）除以 耗電功率（千瓦）；1 冷凍噸約等於 3.517 千瓦；每冷凍噸耗電量等於 3.517 除以 COP。<br>' +
          '2. 變頻相似定律：流量與轉速比成正比；揚程與轉速比平方成正比；軸功率與轉速比三次方成正比（轉速降為 0.8 倍時，理論功率為 0.8 的三次方等於 0.512 倍）。<br>' +
          '3. 單位換算陷阱：1 公秉等於 1,000 公升；1 公噸等於 1,000 公斤；1 度電等於 3.6 百萬焦耳；1 千度電等於 1,000 度電。<br>' +
          '4. 投資評估提醒：簡易回收期等於 期初淨投資 除以 年均淨節省現金流（未計折現）；考量資金時間價值時應搭配淨現值或折現回收期檢視。' +
        '</div>' +
      '</div>' +

      '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:10px;overflow-wrap:break-word;word-break:break-word;">' +
        '<div style="font-size:14px;font-weight:700;color:#0f172a;">AnkiDroid 離線複習卡匯出（UTF-8 TSV，雙軌隔離）</div>' +
        '<div style="font-size:12px;color:#475569;line-height:1.5;">Android 裝置建議安裝官方開源免費版 AnkiDroid（套件 com.ichi2.anki），避開仿冒訂閱 App；匯出後於 AnkiDroid「匯入牌組」選擇檔案即可離線複習。</div>' +
        '<label for="studyhub-scope" style="font-size:12px;font-weight:600;color:#334155;">匯出範圍（單一牌組隔離匯出）</label>' +
        '<select id="studyhub-scope" style="width:100%;max-width:100%;box-sizing:border-box;min-height:48px;padding:8px 10px;border-radius:10px;border:1px solid #94a3b8;background:#ffffff;color:#0f172a;font-size:13px;">' + optionsHtml + '</select>' +
        '<label for="studyhub-mode" style="font-size:12px;font-weight:600;color:#334155;">Q-M09B 分流規則</label>' +
        '<select id="studyhub-mode" style="width:100%;max-width:100%;box-sizing:border-box;min-height:48px;padding:8px 10px;border-radius:10px;border:1px solid #94a3b8;background:#ffffff;color:#0f172a;font-size:13px;">' +
          '<option value="A"' + (savedMode === 'A' ? ' selected' : '') + '>模式 A：僅 IPMVP- 題號進專軌；Q-M09B 留 iPAS（加跨概念標籤）</option>' +
          '<option value="B"' + (savedMode === 'B' ? ' selected' : '') + '>模式 B（預設）：題號或單元含 IPMVP 皆進專軌（含 Q-M09B）</option>' +
        '</select>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
          '<button id="studyhub-export-btn" type="button" style="flex:1 1 180px;min-width:0;min-height:48px;padding:0 16px;border-radius:10px;border:none;background:#0f766e;color:#ffffff;font-size:13px;font-weight:700;cursor:pointer;">下載 UTF-8 Anki TSV</button>' +
          '<a href="' + ANKIDROID_URL + '" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;justify-content:center;flex:1 1 160px;min-width:0;min-height:48px;padding:0 16px;border-radius:10px;border:1px solid #0f766e;background:#ffffff;color:#0f766e;font-size:13px;font-weight:700;text-decoration:none;text-align:center;">取得 AnkiDroid（需連網）</a>' +
        '</div>' +
        '<div id="studyhub-status" role="status" aria-live="polite" style="font-size:12px;color:#0f766e;min-height:18px;"></div>' +
        '<div style="font-size:11px;color:#64748b;">註：已接入本機錯題紀錄（ipas_netzero_v7_state / wrongQuestionIds），匯出時仍嚴格維持 iPAS 與 IPMVP 雙軌隔離。</div>' +
      '</div>';

    var modeSel = document.getElementById('studyhub-mode');
    var scopeSel = document.getElementById('studyhub-scope');
    var btn = document.getElementById('studyhub-export-btn');
    var statusEl = document.getElementById('studyhub-status');

    if (modeSel) {
      modeSel.addEventListener('change', function () {
        saveMode(modeSel.value === 'B' ? 'B' : 'A');
      });
    }
    if (btn && scopeSel && modeSel) {
      btn.addEventListener('click', function () {
        loadSequentialAndExport(scopeSel.value, modeSel.value === 'B' ? 'B' : 'A', statusEl, btn);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderStudyHub);
  } else {
    renderStudyHub();
  }
})();
