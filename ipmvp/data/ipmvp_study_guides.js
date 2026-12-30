(function (global) {
  'use strict';

  var STYLE_ID = 'ipmvp-sg-inline-styles';

  function injectStyles() {
    if (typeof document === 'undefined') return;
    if (document.getElementById(STYLE_ID)) return;

    var css = [
      '.sg-wrap { font-family: "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif; color: var(--slate-900, #0F172A); line-height: 1.7; max-width: 100%; box-sizing: border-box; }',
      '.sg-wrap *, .sg-wrap *::before, .sg-wrap *::after { box-sizing: border-box; }',
      '.sg-box { background: #F8FAFC; border: 1px solid var(--slate-200, #E2E8F0); border-radius: 12px; padding: 14px 16px; margin: 12px 0; }',
      '.sg-box-blue { background: #EFF6FF; border-left: 4px solid var(--blue-mid, #1D4ED8); }',
      '.sg-box-green { background: #F0FDF4; border-left: 4px solid var(--green-mid, #166534); }',
      '.sg-box-amber { background: #FFFBEB; border-left: 4px solid var(--amber-warn, #B45309); }',
      '.sg-box-title { font-weight: 800; font-size: 1rem; margin: 0 0 8px 0; color: var(--slate-900, #0F172A); }',
      '.sg-grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; margin: 10px 0; }',
      '.sg-card { background: #FFFFFF; border: 1px solid var(--slate-200, #E2E8F0); border-radius: 10px; padding: 12px 14px; }',
      '.sg-card h4 { margin: 0 0 6px 0; font-size: 0.96rem; color: var(--blue-dark, #1E3A8A); }',
      '.sg-badge { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 0.78rem; font-weight: 700; background: var(--blue-soft, #DBEAFE); color: var(--blue-dark, #1E3A8A); white-space: nowrap; margin-right: 6px; }',
      '.sg-badge-green { background: var(--green-soft, #DCFCE7); color: var(--green-dark, #14532D); }',
      '.sg-badge-amber { background: var(--amber-soft, #FEF3C7); color: var(--amber-warn, #B45309); }',
      '.sg-table-wrap { width: 100%; overflow-x: auto; margin: 10px 0; }',
      '.sg-table { width: 100%; border-collapse: collapse; font-size: 0.92rem; background: #FFFFFF; }',
      '.sg-table th, .sg-table td { border: 1px solid var(--slate-200, #E2E8F0); padding: 8px 10px; text-align: left; vertical-align: top; }',
      '.sg-table th { background: var(--slate-100, #F1F5F9); font-weight: 700; color: var(--slate-900, #0F172A); }',
      '.sg-formula { background: #FFFFFF; border: 1px dashed #94A3B8; border-radius: 10px; padding: 10px 14px; margin: 10px 0; font-weight: 700; color: var(--blue-dark, #1E3A8A); }',
      '.sg-stepper { background: #FFFFFF; border: 1px solid var(--slate-200, #E2E8F0); border-radius: 12px; padding: 14px; margin: 12px 0; }',
      '.sg-step-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }',
      '.sg-step-btn { border: 1px solid #CBD5E1; background: #F8FAFC; color: var(--slate-700, #334155); border-radius: 8px; padding: 7px 12px; font-size: 0.9rem; font-weight: 700; cursor: pointer; transition: all 0.15s ease; }',
      '.sg-step-btn:hover { background: #EFF6FF; border-color: #93C5FD; }',
      '.sg-step-btn.is-active { background: var(--blue-mid, #1D4ED8); color: #FFFFFF; border-color: var(--blue-mid, #1D4ED8); }',
      '.sg-step-panel { display: none; background: #F8FAFC; border: 1px solid var(--slate-200, #E2E8F0); border-radius: 10px; padding: 12px 14px; }',
      '.sg-step-panel.is-open { display: block; }',
      '.sg-step-next { margin-top: 10px; background: var(--green-mid, #166534); color: #FFFFFF; border: none; border-radius: 8px; padding: 6px 12px; font-size: 0.86rem; font-weight: 700; cursor: pointer; }',
      '.sg-step-next:hover { opacity: 0.92; }',
      '.sg-calc { background: #F0FDF4; border: 1px solid #BBF7D0; border-radius: 12px; padding: 14px 16px; margin: 14px 0; }',
      '.sg-calc-title { font-weight: 800; font-size: 1rem; color: var(--green-dark, #14532D); margin: 0 0 10px 0; }',
      '.sg-calc-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px; }',
      '.sg-field label { display: block; font-size: 0.85rem; font-weight: 700; color: var(--slate-700, #334155); margin-bottom: 4px; }',
      '.sg-field input, .sg-field select { width: 100%; padding: 8px 10px; border: 1px solid #CBD5E1; border-radius: 8px; font-size: 0.95rem; background: #FFFFFF; color: var(--slate-900, #0F172A); }',
      '.sg-calc-out { margin-top: 12px; background: #FFFFFF; border: 1px solid #86EFAC; border-radius: 10px; padding: 10px 14px; font-size: 0.95rem; }',
      '.sg-calc-warn { color: #B91C1C; font-weight: 700; }',
      '.sg-drill-card { background: #FFFFFF; border: 1px solid var(--slate-200, #E2E8F0); border-radius: 12px; padding: 14px 16px; margin: 12px 0; }',
      '.sg-drill-q { font-weight: 700; margin: 0 0 10px 0; color: var(--slate-900, #0F172A); }',
      '.sg-drill-opts { display: grid; gap: 8px; }',
      '.sg-drill-btn { text-align: left; width: 100%; padding: 10px 12px; border: 1px solid #CBD5E1; border-radius: 8px; background: #F8FAFC; color: var(--slate-900, #0F172A); font-size: 0.93rem; cursor: pointer; transition: all 0.15s ease; }',
      '.sg-drill-btn:hover { background: #EFF6FF; border-color: #93C5FD; }',
      '.sg-drill-btn.is-correct { background: #DCFCE7; border-color: #16A34A; color: #14532D; font-weight: 700; }',
      '.sg-drill-btn.is-wrong { background: #FEE2E2; border-color: #DC2626; color: #7F1D1D; font-weight: 700; }',
      '.sg-drill-fb { display: none; margin-top: 10px; padding: 10px 12px; border-radius: 8px; font-size: 0.92rem; }',
      '.sg-drill-fb.is-open { display: block; }',
      '.sg-drill-fb.is-ok { background: #F0FDF4; border: 1px solid #86EFAC; color: #14532D; }',
      '.sg-drill-fb.is-err { background: #FEF2F2; border: 1px solid #FCA5A5; color: #7F1D1D; }'
    ].join('\n');

    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = css;
    document.head.appendChild(style);
  }

  function numVal(calcEl, name) {
    var input = calcEl.querySelector('[data-sg-in="' + name + '"]');
    if (!input) return NaN;
    var val = parseFloat(input.value);
    return Number.isFinite(val) ? val : NaN;
  }

  function fmt(n, digits) {
    if (!Number.isFinite(n)) return '—';
    var d = typeof digits === 'number' ? digits : 2;
    return n.toLocaleString('zh-TW', {
      minimumFractionDigits: 0,
      maximumFractionDigits: d
    });
  }

  function runCalc(calcEl) {
    var type = calcEl.getAttribute('data-sg-calc');
    var out = calcEl.querySelector('[data-sg-out]');
    if (!out) return;

    if (type === 't1-savings') {
      var adjBase = numVal(calcEl, 'adjBase');
      var repUse = numVal(calcEl, 'repUse');
      var nra = numVal(calcEl, 'nra');
      var ef = numVal(calcEl, 'ef');
      if ([adjBase, repUse, nra, ef].some(function (v) { return !Number.isFinite(v); })) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 請輸入有效數字（不可留白或輸入非數字）。</span>';
        return;
      }
      if (adjBase <= 0 || ef < 0) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 基準線用電量必須大於 0，排碳係數不可為負數。</span>';
        return;
      }
      var finalBase = adjBase + nra;
      if (finalBase <= 0) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 加上非例行調整後的基準線必須大於 0，才能計算節電率。</span>';
        return;
      }
      var savings = finalBase - repUse;
      var rate = (savings / finalBase) * 100;
      var co2Ton = (savings * ef) / 1000;
      out.innerHTML = [
        '<div><strong>調整後基準線：</strong>' + fmt(finalBase, 0) + ' kWh（原基準線 ' + fmt(adjBase, 0) + ' 加上 NRA ' + fmt(nra, 0) + '）</div>',
        '<div><strong>真實節電量：</strong><span style="color:#166534;font-weight:800;">' + fmt(savings, 0) + ' kWh</span>（節電率 ' + fmt(rate, 2) + '%）</div>',
        '<div><strong>約當減少排碳量：</strong>' + fmt(co2Ton, 2) + ' 公噸二氧化碳當量（使用係數 ' + fmt(ef, 3) + ' 公斤／度）</div>'
      ].join('');
      return;
    }

    if (type === 't2-fpc') {
      var popN = numVal(calcEl, 'popN');
      var zVal = numVal(calcEl, 'zVal');
      var cv = numVal(calcEl, 'cv');
      var err = numVal(calcEl, 'err');
      if ([popN, zVal, cv, err].some(function (v) { return !Number.isFinite(v); })) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 請輸入有效數字。</span>';
        return;
      }
      if (popN < 1 || zVal <= 0 || cv <= 0 || err <= 0) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 母體總數需大於等於 1，且 Z 值、變異係數與容許誤差必須大於 0。</span>';
        return;
      }
      var n0 = Math.pow((zVal * cv) / err, 2);
      var denom = popN + n0 - 1;
      var nFpc = denom > 0 ? Math.ceil((popN * n0) / denom) : Math.ceil(n0);
      if (nFpc > popN) nFpc = Math.floor(popN);
      var savedRatio = Math.max(0, ((Math.ceil(n0) - nFpc) / Math.max(1, Math.ceil(n0))) * 100);
      out.innerHTML = [
        '<div><strong>無限母體初算樣本數（n0）：</strong>' + fmt(n0, 1) + ' 台（無條件進位為 ' + Math.ceil(n0) + ' 台）</div>',
        '<div><strong>有限母體校正後實際抽樣數（n）：</strong><span style="color:#166534;font-weight:800;">' + nFpc + ' 台</span>（母體共 ' + Math.floor(popN) + ' 台）</div>',
        '<div><strong>FPC 幫你省下的量測工作量：</strong>約減少 ' + fmt(savedRatio, 1) + '% 的重複抽樣儀表成本。</div>'
      ].join('');
      return;
    }

    if (type === 't3-srss') {
      var eFlow = numVal(calcEl, 'eFlow');
      var eSup = numVal(calcEl, 'eSup');
      var eRet = numVal(calcEl, 'eRet');
      var annualSave = numVal(calcEl, 'annualSave');
      var mvCost = numVal(calcEl, 'mvCost');
      if ([eFlow, eSup, eRet, annualSave, mvCost].some(function (v) { return !Number.isFinite(v); })) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 請輸入有效數字。</span>';
        return;
      }
      if (eFlow < 0 || eSup < 0 || eRet < 0 || annualSave <= 0 || mvCost < 0) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 誤差與預算不可為負數，且年度預計節能金額須大於 0。</span>';
        return;
      }
      var srss = Math.sqrt(eFlow * eFlow + eSup * eSup + eRet * eRet);
      var linearSum = eFlow + eSup + eRet;
      var budgetPct = (mvCost / annualSave) * 100;
      var budgetHint = budgetPct < 3
        ? '低於 3%：預算偏低，需確認是否過度簡化量測而增加爭議風險。'
        : (budgetPct <= 10
          ? '落在 3% 至 10% 之間：符合 IPMVP 實務黃金合理區間。'
          : '高於 10%：M&V 成本過高，建議評估改採 Option A 或簡化邊界。');
      out.innerHTML = [
        '<div><strong>方和根總合成誤差（SRSS）：</strong><span style="color:#166534;font-weight:800;">±' + fmt(srss, 2) + '%</span>（若直接相加會高估為 ±' + fmt(linearSum, 2) + '%）</div>',
        '<div><strong>M&V 預算占年度節能金額比例：</strong>' + fmt(budgetPct, 2) + '% — ' + budgetHint + '</div>'
      ].join('');
      return;
    }

    if (type === 't4-stats') {
      var nMonths = numVal(calcEl, 'nMonths');
      var yBar = numVal(calcEl, 'yBar');
      var rmse = numVal(calcEl, 'rmse');
      var sumErr = numVal(calcEl, 'sumErr');
      var savePct = numVal(calcEl, 'savePct');
      if ([nMonths, yBar, rmse, sumErr, savePct].some(function (v) { return !Number.isFinite(v); })) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 請輸入有效數字。</span>';
        return;
      }
      if (nMonths < 1 || yBar <= 0 || rmse < 0) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 樣本月數需大於等於 1、平均用電量須大於 0、RMSE 不可為負。</span>';
        return;
      }
      var cvRmse = (rmse / yBar) * 100;
      var nmbe = (sumErr / (nMonths * yBar)) * 100;
      var cvPass = cvRmse <= 15;
      var nmbePass = Math.abs(nmbe) <= 5;
      var signalHint = savePct > cvRmse
        ? '節電率（' + fmt(savePct, 1) + '%）大於模型離散誤差，節能訊號清楚可辨！'
        : '節電率（' + fmt(savePct, 1) + '%）小於或接近模型誤差，節電成果容易被雜訊淹沒，需延長觀察期或改善模型。';
      out.innerHTML = [
        '<div><strong>CV(RMSE) 離散度：</strong>' + fmt(cvRmse, 2) + '% → ' + (cvPass ? '<span style="color:#166534;font-weight:800;">符合 ASHRAE 14 月資料門檻（小於等於 15%）</span>' : '<span style="color:#B91C1C;font-weight:800;">超過 15% 門檻，模型離散度偏高</span>') + '</div>',
        '<div><strong>NMBE 平均偏差：</strong>' + fmt(nmbe, 2) + '% → ' + (nmbePass ? '<span style="color:#166534;font-weight:800;">符合 ±5% 門檻（無系統性高估或低估）</span>' : '<span style="color:#B91C1C;font-weight:800;">超出 ±5% 門檻，模型有系統性偏移</span>') + '</div>',
        '<div><strong>高中生訊號判讀：</strong>' + signalHint + '</div>'
      ].join('');
      return;
    }

    if (type === 't5-nra') {
      var predBase = numVal(calcEl, 'predBase');
      var repActual = numVal(calcEl, 'repActual');
      var addLoad = numVal(calcEl, 'addLoad');
      var dropLoad = numVal(calcEl, 'dropLoad');
      if ([predBase, repActual, addLoad, dropLoad].some(function (v) { return !Number.isFinite(v); })) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 請輸入有效數字。</span>';
        return;
      }
      if (predBase <= 0 || addLoad < 0 || dropLoad < 0) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 基準線預測需大於 0，新增與減少負載請填非負數（系統會自動處理正負號）。</span>';
        return;
      }
      var netNra = addLoad - dropLoad;
      var adjBaseline = predBase + netNra;
      var trueSavings = adjBaseline - repActual;
      var naiveSavings = predBase - repActual;
      out.innerHTML = [
        '<div><strong>淨非例行調整量（NRA）：</strong>' + (netNra >= 0 ? '+' : '') + fmt(netNra, 0) + ' kWh（新增設備 ' + fmt(addLoad, 0) + ' 減去 停機減產 ' + fmt(dropLoad, 0) + '）</div>',
        '<div><strong>調整後基準線：</strong>' + fmt(adjBaseline, 0) + ' kWh</div>',
        '<div><strong>最終真實節電量：</strong><span style="color:#166534;font-weight:800;">' + fmt(trueSavings, 0) + ' kWh</span>（若未做 NRA 會誤算為 ' + fmt(naiveSavings, 0) + ' kWh）</div>'
      ].join('');
      return;
    }

    if (type === 't6-utilities') {
      var designDt = numVal(calcEl, 'designDt');
      var actualDt = numVal(calcEl, 'actualDt');
      var sensorErr = numVal(calcEl, 'sensorErr');
      var baseKw = numVal(calcEl, 'baseKw');
      var speedPct = numVal(calcEl, 'speedPct');
      if ([designDt, actualDt, sensorErr, baseKw, speedPct].some(function (v) { return !Number.isFinite(v); })) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 請輸入有效數字。</span>';
        return;
      }
      if (designDt <= 0 || actualDt <= 0 || sensorErr < 0 || baseKw < 0 || speedPct <= 0 || speedPct > 120) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 溫差須大於 0，功率與誤差不可為負，轉速比例請介於 1% 至 120%。</span>';
        return;
      }
      var dtAbsErr = Math.sqrt(sensorErr * sensorErr + sensorErr * sensorErr);
      var designRelErr = (dtAbsErr / designDt) * 100;
      var actualRelErr = (dtAbsErr / actualDt) * 100;
      var ratio = speedPct / 100;
      var newKw = baseKw * ratio * ratio * ratio;
      var pumpSavePct = (1 - ratio * ratio * ratio) * 100;
      out.innerHTML = [
        '<div><strong>【冰水溫差 RSS 誤差】</strong>兩支溫度計合成絕對誤差為 ±' + fmt(dtAbsErr, 3) + ' °C；設計溫差（' + fmt(designDt, 1) + '°C）相對誤差僅 ' + fmt(designRelErr, 1) + '%，實測低溫差（' + fmt(actualDt, 1) + '°C）相對誤差暴增為 <span style="color:#B91C1C;font-weight:800;">' + fmt(actualRelErr, 1) + '%</span>！</div>',
        '<div><strong>【泵浦相似定律三次方】</strong>轉速降為 ' + fmt(speedPct, 0) + '% 時，理論功率從 ' + fmt(baseKw, 1) + ' kW 降至 <span style="color:#166534;font-weight:800;">' + fmt(newKw, 2) + ' kW</span>（理論節電率 ' + fmt(pumpSavePct, 1) + '%）。</div>'
      ].join('');
    }
  }

  var IPMVP_STUDY_GUIDES = {
    T1: {
      id: 'T1',
      title: 'T1｜IPMVP 與 M&V 基礎架構',
      subtitle: '用白話搞懂「反事實基準線」、節能量方程式與台灣能源管理法紅線',
      accordions: [
        {
          id: 'T1-A1',
          badge: '費曼學習法',
          title: '核心深度拆解與費曼學習法：什麼是「量不到」的節能量？',
          defaultOpen: true,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-blue">',
            '    <div class="sg-box-title">💡 高中生生活比喻：沒裝變頻冷氣前，如果今年一樣熱會花多少電？</div>',
            '    <p>電表只會告訴你「換了新冷氣之後用了多少度電」，但它永遠不會顯示「如果你沒換冷氣，在同樣爆熱的今年夏天會花多少度電」。<strong>節能量其實是一個「不存在的平行宇宙」與「現實世界」的差值</strong>！IPMVP 的任務，就是用科學方法把那個「沒改設備的平行宇宙（稱為<strong>調整後基準線</strong>）」準確算出來，才能算出真正省了多少電。</p>',
            '  </div>',
            '  <div class="sg-grid-2">',
            '    <div class="sg-card">',
            '      <h4>🏭 工廠應用情境</h4>',
            '      <p>晶圓廠或塑膠射出廠今年訂單變多、產量增加 20%，總電費反而比去年高。透過 IPMVP 把「產量變多」校準進基準線後，就能證明單位產品耗電量其實下降了 12%，避免節能專案被誤判失敗。</p>',
            '    </div>',
            '    <div class="sg-card">',
            '      <h4>🏢 商辦與 ESCO 情境</h4>',
            '      <p>ESCO（能源技術服務業）幫商辦大樓換裝高效率冰水主機，簽訂節能績效保證合約。夏天遇到百年高溫時，M&V 團隊必須把「外氣溫度升高」納入調整，才不會讓 ESCO 團隊背黑鍋，確保雙方分潤公平。</p>',
            '    </div>',
            '  </div>',
            '  <div class="sg-box">',
            '    <div class="sg-box-title">🧭 IPMVP 六大核心原則（口訣：準完保關透）</div>',
            '    <p><strong>準確性（Accurate）</strong>、<strong>完整性（Complete）</strong>、<strong>保守性（Conservative，寧可少算也不要膨風）</strong>、<strong>一致性（Consistent）</strong>、<strong>相關性（Relevant）</strong>、<strong>透明度（Transparent）</strong>。其中「保守性」是考場最愛考的底線：遇到資料不確定時，要選擇讓節能量較保守、不誇大的處理方式。</p>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T1-A2',
          badge: '法規與標準',
          title: '法規延伸與規範標準框架：台灣能源管理法 800 kW 與三大標準邊界',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-amber">',
            '    <div class="sg-box-title">⚖️ 台灣《能源管理法》契約容量超過 800 kW 用戶三大法定義務</div>',
            '    <ul>',
            '      <li><strong>設置能源管理人員（能管員）：</strong>契約容量超過 800 kW 的能源用戶，依法必須設置合格能管員專責推動節能。</li>',
            '      <li><strong>每年一月底前申報：</strong>必須於每年 1 月 31 日前向中央主管機關（經濟部能源署）申報上一年度能源使用資料及節能執行情形。</li>',
            '      <li><strong>年平均節電率 1% 目標：</strong>能源用戶應執行節約能源措施，並以達成年平均節電率 1% 以上為法定節電目標，未達標需提報改善計畫。</li>',
            '    </ul>',
            '  </div>',
            '  <div class="sg-table-wrap">',
            '    <table class="sg-table">',
            '      <thead><tr><th>標準名稱</th><th>定位與核心角色</th><th>適用邊界與實務分工</th></tr></thead>',
            '      <tbody>',
            '        <tr><td><strong>IPMVP（EVO）</strong></td><td>國際量測與驗證協定</td><td>全球 ESCO 與節能專案最通用的 M&V 框架，定義 Options A–D 與調整邏輯，重在「透明且具成本效益」。</td></tr>',
            '        <tr><td><strong>ISO 50001</strong></td><td>能源管理系統（EnMS）</td><td>聚焦組織層級的 PDCA 持續改善流程，包含能源基線（EnB）與能源績效指標（EnPI），不細究單一專案數學細節。</td></tr>',
            '        <tr><td><strong>ISO 50015</strong></td><td>能源績效量測與驗證標準</td><td>與 IPMVP 高度相容，將 M&V 原則轉化為 ISO 稽核語言，常搭配 ISO 50001 作為第三方查驗依據。</td></tr>',
            '        <tr><td><strong>ASHRAE Guideline 14</strong></td><td>美國冷凍空調學會技術指南</td><td>專門提供嚴謹的統計門檻數字（例如月模型 CV(RMSE) ≦ 15%、NMBE ±5%），是 IPMVP Option C 與 D 的數學靠山。</td></tr>',
            '      </tbody>',
            '    </table>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T1-A3',
          badge: '白話數學與試算',
          title: '高中生白話數學與 One-by-One 逐步互動解析＋歸一化節電計算機',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-formula">核心公式：真實節電量 等於 調整後基準線用電量 減去 報告期實測用電量（調整後基準線 等於 基準期模型預測值 加上或減去 非例行調整量）</div>',
            '  <p><strong>物理意義白話說：</strong>就像比較你高一和高二的段考進步多少，不能直接拿數學 80 分減去 75 分，因為高二考卷比較難！必須先把高一的成績「歸一化」換算成跟高二同一張考卷的難度（調整後基準線），再減去你高二的實際分數，才是真正的進步。</p>',
            '  <div class="sg-stepper" data-sg-stepper="T1">',
            '    <div class="sg-step-tabs">',
            '      <button type="button" class="sg-step-btn is-active" data-sg-step-btn="1">Step 1：建立歸一化基準線</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="2">Step 2：扣掉報告期實測電量</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="3">Step 3：乘以排碳係數算減碳</button>',
            '    </div>',
            '    <div class="sg-step-panel is-open" data-sg-step-panel="1">',
            '      <p><strong>題目情境：</strong>某商辦在相同氣候條件下，由基準線模型算出「若沒改節能設備，本月應該會用 120,000 度電」。但本月恰好新裝了一台不在原計畫內的大型伺服器（額外耗電 5,000 度）。</p>',
            '      <p><strong>Step 1 算式：</strong>調整後基準線 等於 120,000 加上 5,000 等於 <strong>125,000 度</strong>（先把新伺服器的電加回來，站在同一個起跑點比較）。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="2">下一步：進入 Step 2 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="2">',
            '      <p><strong>Step 2 算式：</strong>已知本月電表實際抄表讀數為 95,000 度。因此，真實節電量 等於 125,000 減去 95,000 等於 <strong>30,000 度（kWh）</strong>。</p>',
            '      <p><strong>關鍵提醒：</strong>如果忘了加上那 5,000 度非例行調整，節電量會被低估成 25,000 度！</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="3">下一步：進入 Step 3 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="3">',
            '      <p><strong>Step 3 算式：</strong>若採用台電電力排碳係數 0.466 公斤二氧化碳當量／度，減碳量 等於 30,000 乘以 0.466 等於 13,980 公斤，再除以 1,000 等於 <strong>13.98 公噸二氧化碳當量</strong>。</p>',
            '    </div>',
            '  </div>',
            '  <div class="sg-calc" data-sg-calc="t1-savings">',
            '    <div class="sg-calc-title">🧮 極簡試算器：歸一化節電量與 0.466 排碳換算</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>基準線模型預測值 (kWh)</label><input type="number" data-sg-in="adjBase" value="120000" min="1"></div>',
            '      <div class="sg-field"><label>非例行調整 NRA (+加回/-扣除, kWh)</label><input type="number" data-sg-in="nra" value="5000"></div>',
            '      <div class="sg-field"><label>報告期實測用電量 (kWh)</label><input type="number" data-sg-in="repUse" value="95000" min="0"></div>',
            '      <div class="sg-field"><label>電力排碳係數 (kg CO2e/kWh)</label><input type="number" data-sg-in="ef" value="0.466" step="0.001" min="0"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T1-A4',
          badge: '觀念演練',
          title: '觀念題淺顯互動情境演練（點擊選項即時批改）',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-drill-card" data-sg-question="T1-Q1">',
            '    <div class="sg-drill-q">情境 1：某工廠更換高效率空壓機後，因為訂單大增，總電費反而比去年同期多了 8%。廠長質疑節能專案無效，請問 M&V 工程師最應該怎麼處理？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T1-Q1" data-sg-correct="false">A. 直接拿去年電費減今年電費，承認專案失敗</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T1-Q1" data-sg-correct="true">B. 把今年的產量帶入基準線模型，算出「沒換空壓機在今年產量下會花多少電」再相減</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T1-Q1" data-sg-correct="false">C. 改用去年最熱那一個月的電費當基準線，讓數字看起來比較好看</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T1-Q1" data-sg-msg="白話觀念提醒：直接相減會把『產量變多』誤算成『設備耗電』！必須先做例行調整，將基準線歸一化到報告期的產量條件，才是真正的節電量。"></div>',
            '  </div>',
            '  <div class="sg-drill-card" data-sg-question="T1-Q2">',
            '    <div class="sg-drill-q">情境 2：公司契約容量為 950 kW，依台灣《能源管理法》規定，下列哪一項屬於法定義務？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T1-Q2" data-sg-correct="false">A. 只有超過 5,000 kW 才需要設置能管員</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T1-Q2" data-sg-correct="true">B. 須設置能管員、每年一月底前申報能源使用資料，並以年平均節電率 1% 為目標</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T1-Q2" data-sg-correct="false">C. 必須強制取得 ISO 50001 與 ASHRAE 14 雙重認證</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T1-Q2" data-sg-msg="白話觀念提醒：契約容量超過 800 kW 即達法規門檻！三大義務一定要背熟：設能管員、每年 1 月底前申報、年節電率 1% 目標。"></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        }
      ]
    },

    T2: {
      id: 'T2',
      title: 'T2｜四大量測驗證選項 Options A–D',
      subtitle: '搞懂全廠電表 vs 設備隔離量測，以及 Option A 抽樣 FPC 與互動效應',
      accordions: [
        {
          id: 'T2-A1',
          badge: '費曼學習法',
          title: '核心深度拆解與費曼學習法：A、B、C、D 四種量法怎麼選？',
          defaultOpen: true,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-blue">',
            '    <div class="sg-box-title">💡 高中生生活比喻：想知道減肥有效嗎？「看體重計」還是「量腰圍」？</div>',
            '    <p>假設你換了一雙跑鞋想變瘦：<strong>Option A</strong> 像是「量幾次跑步速度，其它靠估算」；<strong>Option B</strong> 像是「全程戴運動手環量這雙鞋消耗的卡路里（隔離單一設備）」；<strong>Option C</strong> 像是「直接站上家裡體重計看總體重（全廠總電表）」，但要注意如果你同時戒掉宵夜，體重計分不清是哪一項的功勞；<strong>Option D</strong> 則是「用電腦模擬器跑出沒穿這雙鞋的虛擬體重（校準模擬）」！</p>',
            '  </div>',
            '  <div class="sg-table-wrap">',
            '    <table class="sg-table">',
            '      <thead><tr><th>選項</th><th>量測邊界</th><th>關鍵參數做法</th><th>最佳適用情境</th></tr></thead>',
            '      <tbody>',
            '        <tr><td><strong>Option A</strong></td><td>局部改造隔離量測</td><td>只實測關鍵參數（如功率），運轉時數可採約定估算</td><td>LED 照明更換、定頻馬達換高效率馬達（負載穩定）</td></tr>',
            '        <tr><td><strong>Option B</strong></td><td>改造設備隔離全量測</td><td>功率與運轉時數全部長期連續實測</td><td>變頻冰水主機、空壓機、變頻泵浦（負載會劇烈跳動）</td></tr>',
            '        <tr><td><strong>Option C</strong></td><td>全設施（總電表）</td><td>直接用台電總電表或帳單做迴歸分析</td><td>全廠多項設備同時改造，且節電量占總電費至少 10% 以上</td></tr>',
            '        <tr><td><strong>Option D</strong></td><td>校準能源模擬</td><td>用建築模擬軟體（如 eQuest / EnergyPlus）建模並校準</td><td>新建大樓（沒有基準期歷史電費）或超複雜空調互動系統</td></tr>',
            '      </tbody>',
            '    </table>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T2-A2',
          badge: '法規與標準',
          title: '法規延伸與規範標準框架：互動效應與量測邊界合規性',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-amber">',
            '    <div class="sg-box-title">⚖️ 為什麼照明節能常需要算「互動效應」？</div>',
            '    <p>把商辦的傳統燈管換成發熱量極低的 LED 燈時，燈具散熱變少，夏天冷氣需要帶走的熱量也跟著變少（空調更省電，正互動效應）；但到了寒流來襲的冬天，如果大樓需要開暖氣，暖氣反而要多燒一點電（負互動效應）。Option A 與 Option B 因為量測邊界只畫在「燈具本身」，如果合約或 ISO 50015 查驗要求納入空調連動影響，就必須明確估算互動效應，或直接改用涵蓋全大樓的 Option C。</p>',
            '  </div>',
            '  <div class="sg-box sg-box-green">',
            '    <div class="sg-box-title">📌 台灣 800 kW 用戶申報與 ESCO 專案選型建議</div>',
            '    <p>若企業要向能源署申報「年節電率 1%」或申請政府節能補助，通常單一設備補助案件（如冰水主機汰換）偏好使用 <strong>Option B</strong>（可明確切出該設備省幾度電）；若是整體能源績效保證專案（ESPC），則常以 <strong>Option C</strong> 搭配台電帳單為主，除非全廠節電占比低於 10%（訊號太小會被總電表雜訊淹沒），才拆回 Option B。</p>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T2-A3',
          badge: '白話數學與試算',
          title: '高中生白話數學與 One-by-One 逐步互動解析＋Option A 抽樣 FPC 計算機',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-formula">抽樣公式：初算樣本數 n0 等於 (Z值 乘以 變異係數 除以 容許誤差) 的平方；有限母體校正後 n 等於 (母體總數 乘以 n0) 除以 (母體總數 加上 n0 減去 1)</div>',
            '  <p><strong>物理意義白話說：</strong>全校有 200 間教室換 LED 燈，不可能每間都裝電表！如果教室數是無限大，公式算出要抽 35 間；但全校總共才 200 間，你每抽一間，剩下的未知教室就變少一間，資訊重複度變高，所以「有限母體校正（FPC）」會幫你把 35 間打折成 30 間，省錢又保有同樣準確度！</p>',
            '  <div class="sg-stepper" data-sg-stepper="T2">',
            '    <div class="sg-step-tabs">',
            '      <button type="button" class="sg-step-btn is-active" data-sg-step-btn="1">Step 1：決定 Z 值與變異度</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="2">Step 2：算出無限母體樣本 n0</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="3">Step 3：套用 FPC 打折算最終 n</button>',
            '    </div>',
            '    <div class="sg-step-panel is-open" data-sg-step-panel="1">',
            '      <p><strong>題目情境：</strong>工廠共有 200 盞同型號高天井燈，要採用 Option A 抽樣量測功率。要求 90% 信賴水準（對應 Z 值等於 1.645）、容許相對誤差為 10%（0.10），預估燈具功率變異係數 CV 為 0.30。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="2">下一步：進入 Step 2 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="2">',
            '      <p><strong>Step 2 算式：</strong>先算括號內：1.645 乘以 0.30 除以 0.10 等於 4.935。接著把 4.935 平方（4.935 乘以 4.935），得到無限母體初算樣本數 n0 約等於 <strong>24.35 盞</strong>。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="3">下一步：進入 Step 3 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="3">',
            '      <p><strong>Step 3 算式：</strong>套入有限母體校正（母體總數 200 盞）：分子為 200 乘以 24.35 等於 4,870；分母為 200 加上 24.35 減去 1 等於 223.35。4,870 除以 223.35 等於 21.8，無條件進位為 <strong>22 盞</strong>！</p>',
            '    </div>',
            '  </div>',
            '  <div class="sg-calc" data-sg-calc="t2-fpc">',
            '    <div class="sg-calc-title">🧮 極簡試算器：Option A 抽樣數與有限母體校正（FPC）</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>母體總數 N (台/盞)</label><input type="number" data-sg-in="popN" value="200" min="1"></div>',
            '      <div class="sg-field"><label>信賴水準對應 Z 值</label><select data-sg-in="zVal"><option value="1.282">80% (Z=1.282)</option><option value="1.645" selected>90% (Z=1.645)</option><option value="1.96">95% (Z=1.96)</option></select></div>',
            '      <div class="sg-field"><label>預估變異係數 CV</label><input type="number" data-sg-in="cv" value="0.30" step="0.05" min="0.01"></div>',
            '      <div class="sg-field"><label>容許相對誤差 e</label><input type="number" data-sg-in="err" value="0.10" step="0.01" min="0.01"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T2-A4',
          badge: '觀念演練',
          title: '觀念題淺顯互動情境演練（點擊選項即時批改）',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-drill-card" data-sg-question="T2-Q1">',
            '    <div class="sg-drill-q">情境 1：某醫院只更換了一台 500 噸的變頻離心式冰水主機，預估只占全院總電費的 4%。為了精準驗收這台主機的節電成效，應該選哪一個 IPMVP 選項？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T2-Q1" data-sg-correct="false">A. Option C（全院總電表），因為帳單最便宜</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T2-Q1" data-sg-correct="true">B. Option B（隔離設備全量測），連續量測主機功率與運轉負荷</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T2-Q1" data-sg-correct="false">C. Option A，只量一次開機瞬間電流，運轉時數用猜的</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T2-Q1" data-sg-msg="白話觀念提醒：節電量只占總電費 4%（低於 10% 黃金門檻），用 Option C 會被醫院其他醫療設備的雜訊淹沒！且變頻主機負載會隨氣溫跳動，不能用 Option A 估算時數，必須用 Option B。"></div>',
            '  </div>',
            '  <div class="sg-drill-card" data-sg-question="T2-Q2">',
            '    <div class="sg-drill-q">情境 2：一棟剛落成啟用的全新綠建築商辦，業主想驗證當初設計的高效能外牆與空調系統比傳統法規建築省多少電，卻完全沒有「改造前的歷史電費帳單」，該選哪一個選項？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T2-Q2" data-sg-correct="false">A. Option C，先抄第一個月電費當基準線</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T2-Q2" data-sg-correct="true">B. Option D（校準能源模擬），建立虛擬基準建築模型並用實測數據校準</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T2-Q2" data-sg-correct="false">C. Option A，抽樣量測插座電壓</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T2-Q2" data-sg-msg="白話觀念提醒：沒有歷史資料（例如新建建築）或系統過於複雜難以拆解時，Option D 校準模擬是唯一解方！"></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        }
      ]
    },

    T3: {
      id: 'T3',
      title: 'T3｜M&V 計畫書擬定實務',
      subtitle: '掌握計畫書 13 項要素、儀表校準 NIST/TAF 溯源、直管段與 M&V 預算邊界',
      accordions: [
        {
          id: 'T3-A1',
          badge: '費曼學習法',
          title: '核心深度拆解與費曼學習法：為什麼要先寫「遊戲規則」再動工？',
          defaultOpen: true,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-blue">',
            '    <div class="sg-box-title">💡 高中生生活比喻：M&V 計畫書就是球賽開打前的「裁判規則手冊」</div>',
            '    <p>如果籃球比賽打到第四節剩 10 秒才在爭論「踩三分線算兩分還是三分」，現場一定吵翻天！<strong>M&V 計畫書必須在節能設備動工前就寫好並簽字確認</strong>，白紙黑字寫清楚：電表裝在哪裡、多久校正一次、遇到停電或擴廠怎麼調整、費用誰出，這就是避免未來業主與 ESCO 對簿公堂的保命符。</p>',
            '  </div>',
            '  <div class="sg-grid-2">',
            '    <div class="sg-card">',
            '      <h4>🔧 現場施工常見地雷：直管段不足</h4>',
            '      <p>超音波或電磁流量計如果裝在彎頭或閥門正後方，水流就像剛轉過彎的車陣一樣亂七八糟，測出來的流量會嚴重失準。實務上必須保留<strong>上游至少 10 倍管徑（10D）、下游至少 5 倍管徑（5D）</strong>的平直管段讓水流穩定。</p>',
            '    </div>',
            '    <div class="sg-card">',
            '      <h4>🌡️ 溫度感測器選型：RTD 與匹配對</h4>',
            '      <p>冰水供回水溫差很小，不能用便宜的熱電偶隨便量，必須使用高精度的 <strong>RTD（白金電阻溫度計，如 Pt100）</strong>，而且供水與回水兩支感測器最好在出廠時做「成對校準（Matched Pair）」，才能把溫差誤差壓到最低。</p>',
            '    </div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T3-A2',
          badge: '法規與標準',
          title: '法規延伸與規範標準框架：計量溯源（TAF/NIST）與 800 kW 檔案保存',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-amber">',
            '    <div class="sg-box-title">⚖️ 台灣實務查驗與《能源管理法》文件要求</div>',
            '    <ul>',
            '      <li><strong>儀表校準溯源：</strong>所有用於節能驗證或申請政府補助的電表、流量計與溫度計，必須具備可追溯至國家標準的校準報告（台灣為 <strong>TAF</strong> 認證實驗室，美國對應 <strong>NIST</strong>），不可拿沒校驗過的感測器當證據。</li>',
            '      <li><strong>契約容量超過 800 kW 用戶：</strong>在每年一月底前申報節能成果及達成年節電率 1% 目標時，若採用 BAS（建築自動化系統）趨勢紀錄作為佐證，須妥善歸檔原始數據、M&V 計畫書與校準證書以備能源署抽查。</li>',
            '      <li><strong>IPMVP 計畫書核心要素：</strong>涵蓋 ECM 描述、選項選擇、量測邊界、基準期資料、報告期時間、分析程序、預計準確度與 M&V 預算及權責分配（完整共 13/14 項要素）。</li>',
            '    </ul>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T3-A3',
          badge: '白話數學與試算',
          title: '高中生白話數學與 One-by-One 逐步互動解析＋SRSS 誤差與預算試算器',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-formula">方和根誤差合成（SRSS）：總誤差 等於 平方根（誤差1的平方 加上 誤差2的平方 加上 誤差3的平方）</div>',
            '  <p><strong>物理意義白話說：</strong>假設流量計、供水溫度計、回水溫度計各有 1.5%、0.5%、0.5% 的誤差。三個獨立的儀表<strong>幾乎不可能在同一秒鐘同時往最壞的方向偏到極限</strong>！所以統計學不會直接把它們加起來（1.5 加上 0.5 加上 0.5 等於 2.5%），而是用畢氏定理（平方相加再開根號）算出更真實的合成誤差。</p>',
            '  <div class="sg-stepper" data-sg-stepper="T3">',
            '    <div class="sg-step-tabs">',
            '      <button type="button" class="sg-step-btn is-active" data-sg-step-btn="1">Step 1：列出各儀表誤差</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="2">Step 2：平方相加再開根號</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="3">Step 3：檢核 M&V 預算占比</button>',
            '    </div>',
            '    <div class="sg-step-panel is-open" data-sg-step-panel="1">',
            '      <p><strong>題目情境：</strong>冰水系統量測冷凍能力，流量計誤差 ±1.5%，供水與回水溫度計誤差各 ±0.5%。同時該專案每年預計節省電費 300 萬元，M&V 計畫編列預算 18 萬元。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="2">下一步：進入 Step 2 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="2">',
            '      <p><strong>Step 2 算式：</strong>先算平方和：1.5 乘以 1.5 等於 2.25；0.5 乘以 0.5 等於 0.25；0.5 乘以 0.5 等於 0.25。三者相加等於 2.75。將 2.75 開平方根，得到合成總誤差約為 <strong>±1.66%</strong>。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="3">下一步：進入 Step 3 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="3">',
            '      <p><strong>Step 3 算式：</strong>M&V 預算占比 等於 18 萬元 除以 300 萬元 乘以 100%，等於 <strong>6.0%</strong>。IPMVP 實務建議 M&V 預算應控制在年度節能收益的 <strong>3% 至 10%</strong> 之間，6.0% 代表成本與精準度平衡得很好！</p>',
            '    </div>',
            '  </div>',
            '  <div class="sg-calc" data-sg-calc="t3-srss">',
            '    <div class="sg-calc-title">🧮 極簡試算器：儀表合成誤差（SRSS）與 M&V 預算占比</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>流量計相對誤差 (%)</label><input type="number" data-sg-in="eFlow" value="1.5" step="0.1" min="0"></div>',
            '      <div class="sg-field"><label>供水溫度計誤差 (%)</label><input type="number" data-sg-in="eSup" value="0.5" step="0.1" min="0"></div>',
            '      <div class="sg-field"><label>回水溫度計誤差 (%)</label><input type="number" data-sg-in="eRet" value="0.5" step="0.1" min="0"></div>',
            '      <div class="sg-field"><label>年度預計節能金額 (萬元)</label><input type="number" data-sg-in="annualSave" value="300" min="1"></div>',
            '      <div class="sg-field"><label>M&V 計畫預算 (萬元)</label><input type="number" data-sg-in="mvCost" value="18" min="0"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T3-A4',
          badge: '觀念演練',
          title: '觀念題淺顯互動情境演練（點擊選項即時批改）',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-drill-card" data-sg-question="T3-Q1">',
            '    <div class="sg-drill-q">情境 1：廠商在冰水管剛轉過 90 度彎頭的 2 倍管徑處就直接安裝流量計，請問會發生什麼問題？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T3-Q1" data-sg-correct="false">A. 沒問題，彎頭後的水流最均勻</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T3-Q1" data-sg-correct="true">B. 直管段不足（標準需上游 10D、下游 5D），亂流會導致流量讀數嚴重失準</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T3-Q1" data-sg-correct="false">C. 只會影響溫度計，不會影響流量計</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T3-Q1" data-sg-msg="白話觀念提醒：水剛轉彎就像賽車過髮夾彎一樣會擠向外側，必須預留足夠的直管段（常見為上游 10D、下游 5D）讓水流恢復平穩，量測才會準！"></div>',
            '  </div>',
            '  <div class="sg-drill-card" data-sg-question="T3-Q2">',
            '    <div class="sg-drill-q">情境 2：某節能案每年預計節省電費 100 萬元，但廠商提出一個要價 35 萬元的超高規格 M&V 監測計畫，這符合 IPMVP 精神嗎？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T3-Q2" data-sg-correct="false">A. 非常符合，錢花越多越準確</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T3-Q2" data-sg-correct="true">B. 不合理，M&V 預算占比高達 35%，遠超過 3% 至 10% 的實務建議區間</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T3-Q2" data-sg-correct="false">C. 只要有 TAF 校準報告就可以</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T3-Q2" data-sg-msg="白話觀念提醒：殺雞不能用牛刀！IPMVP 強調具成本效益，一般 M&V 預算控制在年節能效益的 3% 到 10% 左右最合理。"></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        }
      ]
    },

    T4: {
      id: 'T4',
      title: 'T4｜M&V 統計學與數學計算',
      subtitle: '用「考卷離散度」秒懂 CV(RMSE) 與 NMBE，用「有效樣本折損」看穿 DW 自相關',
      accordions: [
        {
          id: 'T4-A1',
          badge: '費曼學習法',
          title: '核心深度拆解與費曼學習法：為什麼迴歸模型是 M&V 的水晶球？',
          defaultOpen: true,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-blue">',
            '    <div class="sg-box-title">💡 高中生生活比喻：從「天氣有多熱」預測「冷氣要吃多少電」</div>',
            '    <p>我們把過去 12 個月的「月平均氣溫」跟「每月電費」畫在 XY 座標圖上，找出一條最貼近所有點的直線（這就是<strong>線性迴歸基準線</strong>）。有了這條線，未來只要知道某個月平均氣溫 30°C，就能像水晶球一樣預測出「沒裝節能設備時應該會用多少電」！但如果廠房有「基本固定用電（例如 24 小時不斷電的伺服器）」加上「隨氣溫變化的冷氣用電」，就會形成兩段折線，也就是考題常考的 <strong>3P（三參數變點模型）或 5P 模型</strong>。</p>',
            '  </div>',
            '  <div class="sg-grid-2">',
            '    <div class="sg-card">',
            '      <h4>📏 R²（判定係數）的盲點</h4>',
            '      <p>R² 越高代表自變數（氣溫／產量）越能解釋用電變化（通常要求 0.75 以上）。但如果一整年用電幾乎平平的、不隨氣溫變化，R² 可能會偏低，這時不能只靠 R² 一槍斃命，必須搭配 <strong>CV(RMSE)</strong> 與 <strong>t 值（確認斜率真的顯著）</strong>一起看！</p>',
            '    </div>',
            '    <div class="sg-card">',
            '      <h4>🔗 DW 檢定（Durbin-Watson 自相關）</h4>',
            '      <p>就像連續五天都跟同一位同學對答案，表面上有 5 份資料，其實獨立資訊量打折了！時間序列資料（如逐日或逐月電表）常會有「今天的誤差跟昨天黏在一起」的現象，造成<strong>有效樣本數折損</strong>，讓你誤以為模型很準，所以計算不確定度時必須做自相關修正。</p>',
            '    </div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T4-A2',
          badge: '法規與標準',
          title: '法規延伸與規範標準框架：ASHRAE Guideline 14 門檻與 ISO 50001 EnB',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-amber">',
            '    <div class="sg-box-title">⚖️ ASHRAE Guideline 14 基準線模型驗收紅線</div>',
            '    <p>當使用 Option C 或 Option D 建立月資料基準線迴歸模型時，國際實務與查驗機構普遍採用 ASHRAE Guideline 14 的兩道黃金門檻：</p>',
            '    <ul>',
            '      <li><strong>月資料模型：</strong>CV(RMSE) 必須 <strong>小於等於 15%</strong>，且 NMBE 必須介於 <strong>正負 5%（±5%）</strong> 之間。</li>',
            '      <li><strong>小時資料模型：</strong>因為每小時跳動較大，門檻放寬為 CV(RMSE) <strong>小於等於 30%</strong>，NMBE 必須介於 <strong>正負 10%（±10%）</strong> 之間。</li>',
            '    </ul>',
            '  </div>',
            '  <div class="sg-box sg-box-green">',
            '    <div class="sg-box-title">📌 與台灣 800 kW 能源管理法及 ISO 50001 的連結</div>',
            '    <p>契約容量超過 800 kW 的用戶在導入 ISO 50001 時，必須建立<strong>能源基線（EnB）與能源績效指標（EnPI）</strong>。若企業只拿「今年度電費」除以「去年度電費」，往往忽略產量與氣候影響；使用通過 CV(RMSE) ≦ 15% 檢驗的迴歸模型作為 EnB，在每年一月底申報與第三方查驗時最具說服力。</p>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T4-A3',
          badge: '白話數學與試算',
          title: '高中生白話數學與 One-by-One 逐步互動解析＋基準線／FSU 檢核計算機',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-blue">',
            '    <div class="sg-box-title">🎓 用「考卷平均分數與離散度」秒懂兩大指標</div>',
            '    <ul>',
            '      <li><strong>NMBE（±5% 門檻）＝ 考卷有沒有「整體改錯（系統性偏高或偏低）」：</strong>把每個預測誤差（實際減預測）直接相加再除以總電量。如果正負誤差互相抵消接近 0%，代表模型很公平，沒有偏心高估或低估。</li>',
            '      <li><strong>CV(RMSE)（≦15% 門檻）＝ 預測分數「飄移離散的幅度大不大」：</strong>先把每個誤差平方（避免正負抵消）、取平均、再開根號得到 RMSE，最後除以平均用電量變成百分比。就像全班平均都 70 分，但有人考 100 有人考 40，離散度（CV）就很大！</li>',
            '      <li><strong>DW 自相關與有效樣本折損：</strong>當相鄰兩期的誤差高度正相關（DW 值遠小於 2），真實有效的獨立樣本數會縮水，導致計算 FSU（分數節能不確定度）時標準誤被放大。</li>',
            '    </ul>',
            '  </div>',
            '  <div class="sg-formula">CV(RMSE) 等於 RMSE 除以 平均月用電量 乘以 100%；NMBE 等於 誤差總和 除以 (月數 乘以 平均月用電量) 乘以 100%</div>',
            '  <div class="sg-stepper" data-sg-stepper="T4">',
            '    <div class="sg-step-tabs">',
            '      <button type="button" class="sg-step-btn is-active" data-sg-step-btn="1">Step 1：檢核 CV(RMSE) 離散度</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="2">Step 2：檢核 NMBE 整體偏差</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="3">Step 3：比較節電率與不確定度</button>',
            '    </div>',
            '    <div class="sg-step-panel is-open" data-sg-step-panel="1">',
            '      <p><strong>題目情境：</strong>某工廠建立 12 個月基準線迴歸模型，平均月用電量為 100,000 度，模型算出的均方根誤差 RMSE 為 8,500 度。</p>',
            '      <p><strong>Step 1 算式：</strong>CV(RMSE) 等於 8,500 除以 100,000 乘以 100%，等於 <strong>8.5%</strong>。因為 8.5% 小於等於 15%，通過第一關！</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="2">下一步：進入 Step 2 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="2">',
            '      <p><strong>Step 2 算式：</strong>這 12 個月的誤差總和（實際減預測）為 12,000 度。分母是 12 個月 乘以 100,000 度 等於 1,200,000 度。NMBE 等於 12,000 除以 1,200,000 乘以 100%，等於 <strong>+1.0%</strong>，穩穩落在 ±5% 門檻內，通過第二關！</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="3">下一步：進入 Step 3 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="3">',
            '      <p><strong>Step 3 判讀：</strong>若該專案改造後報告期節電率達到 12%，明顯大於模型本身的離散雜訊（CV(RMSE) 8.5%），這代表節電成果是「真的省下來」，不會被統計不確定度淹沒！</p>',
            '    </div>',
            '  </div>',
            '  <div class="sg-calc" data-sg-calc="t4-stats">',
            '    <div class="sg-calc-title">🧮 極簡試算器：基準線 CV(RMSE) / NMBE 與節電訊號檢核</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>基準期樣本數 (月)</label><input type="number" data-sg-in="nMonths" value="12" min="1"></div>',
            '      <div class="sg-field"><label>平均月用電量 (kWh)</label><input type="number" data-sg-in="yBar" value="100000" min="1"></div>',
            '      <div class="sg-field"><label>模型均方根誤差 RMSE (kWh)</label><input type="number" data-sg-in="rmse" value="8500" min="0"></div>',
            '      <div class="sg-field"><label>預測誤差總和 (kWh)</label><input type="number" data-sg-in="sumErr" value="12000"></div>',
            '      <div class="sg-field"><label>報告期估算節電率 (%)</label><input type="number" data-sg-in="savePct" value="12" step="0.5"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T4-A4',
          badge: '觀念演練',
          title: '觀念題淺顯互動情境演練（點擊選項即時批改）',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-drill-card" data-sg-question="T4-Q1">',
            '    <div class="sg-drill-q">情境 1：某月資料迴歸模型的 NMBE 是 +0.2%（非常接近 0），但 CV(RMSE) 高達 28%，請問這個模型能用嗎？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T4-Q1" data-sg-correct="false">A. 可以，只要 NMBE 在 ±5% 內就代表完全精準</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T4-Q1" data-sg-correct="true">B. 不行！NMBE 接近 0 只是正負大誤差剛好抵消，CV(RMSE) 28% 代表離散度過高（超過 15% 門檻）</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T4-Q1" data-sg-correct="false">C. 可以，代表每個月都穩定多用 0.2%</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T4-Q1" data-sg-msg="白話觀念提醒：就像一個月多猜 +50 分、下個月少猜 -50 分，平均偏差是 0，但單月離散度超大！所以 CV(RMSE) 與 NMBE 必須兩者同時合格。"></div>',
            '  </div>',
            '  <div class="sg-drill-card" data-sg-question="T4-Q2">',
            '    <div class="sg-drill-q">情境 2：時間序列電表資料出現明顯的正自相關（DW 值偏低），這對計算節電不確定度有什麼影響？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T4-Q2" data-sg-correct="false">A. 有效樣本數會增加，讓不確定度變小</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T4-Q2" data-sg-correct="true">B. 有效樣本數會折損縮水，實際不確定度會比表面算的還要大</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T4-Q2" data-sg-correct="false">C. 對不確定度完全沒有影響</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T4-Q2" data-sg-msg="白話觀念提醒：相鄰資料高度黏著時，獨立資訊變少（有效樣本折損），若不修正會低估不確定度，違反 IPMVP 保守性原則。"></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        }
      ]
    },

    T5: {
      id: 'T5',
      title: 'T5｜關鍵議題與例外狀況處理',
      subtitle: '徹底分清「例行調整 vs 非例行調整（NRA）」、靜態因子變動與規避能源使用',
      accordions: [
        {
          id: 'T5-A1',
          badge: '費曼學習法',
          title: '核心深度拆解與費曼學習法：天氣變熱 vs 工廠偷蓋新產線',
          defaultOpen: true,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-blue">',
            '    <div class="sg-box-title">💡 高中生生活比喻：每天都在變的「天氣」vs 突然發生的「搬新室友」</div>',
            '    <p>電費帳單會變，背後原因分兩種：一種是每個月本來就會自然波動的因素（例如氣溫、工廠產量），這叫<strong>例行調整（Routine Adjustments）</strong>，直接帶進迴歸公式就會自動算好；另一種是原本說好不會變的「<strong>靜態因子（Static Factors）</strong>」突然改變了——例如學校宿舍突然多搬進一位室友並多裝一台電暖器，這種突發結構改變就必須靠<strong>非例行調整（NRA, Non-Routine Adjustments）</strong>手動加減回來！</p>',
            '  </div>',
            '  <div class="sg-grid-2">',
            '    <div class="sg-card">',
            '      <h4>⚡ 規避能源使用 vs 標準化節能量</h4>',
            '      <p><strong>規避能源使用（Avoided Energy Use）</strong>是站在「報告期實際條件」算出的省電量（最常見於帳單結算）；<strong>標準化節能量（Normalized Savings）</strong>則是把基準期跟報告期全部拉到同一套「典型氣象年或標準產量」來比較，適合跨年度長期趨勢追蹤。</p>',
            '    </div>',
            '    <div class="sg-card">',
            '      <h4>🚫 防範漂綠與資料缺失處理</h4>',
            '      <p>不可以把「工廠停工減產省下的電」吹捧成「節能改造成效」，這就是漂綠！若遇到電表斷線漏抓資料，應依 IPMVP 計畫書預先約定的插補規則處理，並秉持保守性原則揭露。</p>',
            '    </div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T5-A2',
          badge: '法規與標準',
          title: '法規延伸與規範標準框架：800 kW 申報異動與 ISO 50015 查驗重點',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-amber">',
            '    <div class="sg-box-title">⚖️ 台灣《能源管理法》與 ISO 50001／50015 對靜態因子的嚴格要求</div>',
            '    <ul>',
            '      <li><strong>800 kW 用戶年度申報：</strong>契約容量超過 800 kW 的用戶在每年一月底前申報資料、檢視年節電率 1% 目標時，若該年度廠區有擴建、拆線、製程重大變更或外包停產，必須清楚記錄靜態因子變動並執行 NRA，否則年節電率數字會失真。</li>',
            '      <li><strong>ISO 50001 能源基線調整條件：</strong>ISO 50001 明確規定，只有當靜態因子發生重大變化，或事前約定的調整方法顯示基線已不再反映能源績效時，才應調整能源基線（EnB）並保留完整稽核軌跡。</li>',
            '      <li><strong>ISO 50015 查驗核心：</strong>第三方查驗員最常抽查的就是「非例行調整的計算依據與佐證電表／設備銘牌」，必須做到透明可重現。</li>',
            '    </ul>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T5-A3',
          badge: '白話數學與試算',
          title: '高中生白話數學與 One-by-One 逐步互動解析＋NRA 正負號試算器',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-formula">NRA 正負號口訣：報告期「多出來的非相關負載」要加上去基準線；報告期「少掉的非相關負載」要從基準線扣掉！</div>',
            '  <p><strong>物理意義白話說：</strong>為什麼報告期新裝了一台大機器，反而要把它的耗電量「加進基準線」？因為基準線代表的是「如果沒做節能改造，在今天這種場地狀況下原本會花多少電」。今天場地多了一台機器，那個沒改設備的平行宇宙當然也會多這台機器的電！加回去之後，再減去實際電表，才不會讓原本的節能成果被新機器吃掉。</p>',
            '  <div class="sg-stepper" data-sg-stepper="T5">',
            '    <div class="sg-step-tabs">',
            '      <button type="button" class="sg-step-btn is-active" data-sg-step-btn="1">Step 1：盤點靜態因子增減</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="2">Step 2：計算調整後基準線</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="3">Step 3：得出最終真實節電量</button>',
            '    </div>',
            '    <div class="sg-step-panel is-open" data-sg-step-panel="1">',
            '      <p><strong>題目情境：</strong>商辦大樓基準線模型預測本月用電 150,000 度。但本月一樓新開了一家不在節能合約內的連鎖咖啡廳，額外耗電 25,000 度（新增負載）；同時地下室停車場暫時封閉整修，少用 5,000 度（減少負載）。本月總電表實測 135,000 度。</p>',
            '      <p><strong>Step 1 算式：</strong>淨非例行調整量 NRA 等於 新增負載 25,000 減去 減少負載 5,000，等於 <strong>+20,000 度</strong>。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="2">下一步：進入 Step 2 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="2">',
            '      <p><strong>Step 2 算式：</strong>調整後基準線 等於 原模型預測 150,000 加上 淨調整量 20,000，等於 <strong>170,000 度</strong>。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="3">下一步：進入 Step 3 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="3">',
            '      <p><strong>Step 3 算式：</strong>最終真實節電量 等於 170,000 減去 實測 135,000 等於 <strong>35,000 度</strong>。如果沒做 NRA，直接拿 150,000 減 135,000，會誤以為只省了 15,000 度！</p>',
            '    </div>',
            '  </div>',
            '  <div class="sg-calc" data-sg-calc="t5-nra">',
            '    <div class="sg-calc-title">🧮 極簡試算器：NRA 非例行調整正負號計算機</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>基準期模型預測用電量 (kWh)</label><input type="number" data-sg-in="predBase" value="150000" min="1"></div>',
            '      <div class="sg-field"><label>新增非相關負載 (+, kWh)</label><input type="number" data-sg-in="addLoad" value="25000" min="0"></div>',
            '      <div class="sg-field"><label>停機／減少非相關負載 (-, kWh)</label><input type="number" data-sg-in="dropLoad" value="5000" min="0"></div>',
            '      <div class="sg-field"><label>報告期實測用電量 (kWh)</label><input type="number" data-sg-in="repActual" value="135000" min="0"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T5-A4',
          badge: '觀念演練',
          title: '觀念題淺顯互動情境演練（點擊選項即時批改）',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-drill-card" data-sg-question="T5-Q1">',
            '    <div class="sg-drill-q">情境 1：商辦大樓換裝節能空調後，某樓層突然整個季度空租停用，造成照明與插座用電大幅減少。在計算空調 ESCO 的節電量時，這筆空租減少的電量該怎麼處理？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T5-Q1" data-sg-correct="false">A. 算成 ESCO 的功勞，讓節電量暴增</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T5-Q1" data-sg-correct="true">B. 屬於靜態因子改變，須透過非例行調整（NRA）從基準線中扣除，避免高估節能績效</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T5-Q1" data-sg-correct="false">C. 屬於例行調整，氣溫迴歸會自動扣掉</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T5-Q1" data-sg-msg="白話觀念提醒：樓層空租停用屬於『使用面積／靜態因子』改變！不扣掉就會把沒人上班省的電算成空調的功勞，屬於漂綠或高估！"></div>',
            '  </div>',
            '  <div class="sg-drill-card" data-sg-question="T5-Q2">',
            '    <div class="sg-drill-q">情境 2：下列哪一個變動因素屬於「例行調整（Routine Adjustment）」而非「非例行調整」？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T5-Q2" data-sg-correct="true">A. 每年夏天氣溫比去年同期高了 1.5°C</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T5-Q2" data-sg-correct="false">B. 廠區新增一條原本沒有的冷凍倉儲線</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T5-Q2" data-sg-correct="false">C. 大樓改為 24 小時三班制營運</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T5-Q2" data-sg-msg="白話觀念提醒：氣溫高低變化是原本就在預期內、會週期性變動的『自變數』，屬於例行調整；新增產線或營運班制突變則是靜態因子改變（NRA）。"></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        }
      ]
    },

    T6: {
      id: 'T6',
      title: 'T6｜案例演練與五大公用系統',
      subtitle: '破解冰水低溫差 RSS 誤差陷阱與泵浦／風機相似定律三次方節能威力',
      accordions: [
        {
          id: 'T6-A1',
          badge: '費曼學習法',
          title: '核心深度拆解與費曼學習法：五大公用系統的 M&V 抓漏重點',
          defaultOpen: true,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-blue">',
            '    <div class="sg-box-title">💡 高中生生活比喻：工廠的五大耗電怪獸（空調、空壓、泵浦、風機、鍋爐／照明）</div>',
            '    <p>工廠與大樓的電費單裡，超過 70% 都是公用系統吃掉的。其中<strong>泵浦與風機</strong>最怕「用節流閥硬憋」——就像騎腳踏車一邊拼命踩踏板、一邊死按煞車，浪費電又傷車；改裝<strong>變頻器（VFD）降速</strong>則是直接放慢踩踏板速度，省電效果直接照轉速的<strong>三次方</strong>暴增！而<strong>冰水主機</strong>最怕遇到「大流量、低溫差（Low Delta-T Syndrome）」，水流得太快來不及吸熱，不僅主機效率差，連帶讓 M&V 測量溫差時誤差爆炸！</p>',
            '  </div>',
            '  <div class="sg-grid-2">',
            '    <div class="sg-card">',
            '      <h4>❄️ 空調冰水系統</h4>',
            '      <p>同時量測「冷卻水＋冰水」與「主機電耗」才能算出真實 kW/RT（每冷凍噸耗電）。低溫差會讓溫度計誤差被急遽放大！</p>',
            '    </div>',
            '    <div class="sg-card">',
            '      <h4>💨 空壓機與鍋爐蒸汽</h4>',
            '      <p>空壓機是「以氣壓與風量（SCFM）」為能源驅動變數，常見節能為降壓（每降 1 kg/cm² 約省 7%）與抓漏；鍋爐則須監控排氣含氧量與冷凝水回收率。</p>',
            '    </div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T6-A2',
          badge: '法規與標準',
          title: '法規延伸與規範標準框架：五大公用系統合規量測與 800 kW 實務',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-amber">',
            '    <div class="sg-box-title">⚖️ 五大公用系統在法規申報與查驗的關鍵邊界</div>',
            '    <ul>',
            '      <li><strong>《能源管理法》800 kW 用戶實務：</strong>大型製造業與商辦每年一月底申報並衝刺年節電率 1% 目標時，空壓機變頻、冰水主機汰換與冷卻水塔風機變頻是最主力項目。</li>',
            '      <li><strong>系統邊界不可切太小：</strong>依據 IPMVP 完整性原則，改善「冰水泵浦」可能會連帶影響「冰水主機」的蒸發器換熱效率，若只量泵浦電表而忽略主機耗電變化，會被 ISO 50015 查驗視為邊界不完整！</li>',
            '      <li><strong>電熱設備與需量反應：</strong>高壓用戶需留意功率因數（PF 維持 0.99 以上避免罰款）與契約容量超約罰金，削峰填谷（儲冰系統）雖省電費但總度數未必減少，M&V 計畫書應明確區分「節電量（kWh）」與「需量節省（kW）」。</li>',
            '    </ul>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T6-A3',
          badge: '白話數學與試算',
          title: '高中生白話數學與 One-by-One 逐步互動解析＋冰水溫差與泵浦計算機',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-blue">',
            '    <div class="sg-box-title">🎓 兩個必考物理畫面（完全不需要背艱深微積分）</div>',
            '    <ul>',
            '      <li><strong>冰水低溫差 RSS 誤差傳播（1.5°C vs 5.0°C）：</strong>想像你要用最小刻度 0.2 公分的尺量身高，量 180 公分時誤差微不足道；但如果改量一隻 1.5 公分的螞蟻，0.2 公分的誤差就會變成超大比例！供水、回水兩支溫度計各有 ±0.2°C 誤差，合成誤差約 ±0.283°C：在正常 5.0°C 溫差時只占 5.7%，但在低溫差 1.5°C 時相對誤差會暴衝到 <strong>18.9%</strong>！</li>',
            '      <li><strong>泵浦相似定律三次方（騎腳踏車頂風阻力）：</strong>騎車速度變慢一半，迎面風阻不是減半，而是降到四分之一，所需功率更會掉到八分之一！泵浦與風機在沒有靜壓限制的閉迴路中，<strong>新功率 等於 原功率 乘以 (新轉速除以原轉速) 的三次方</strong>。</li>',
            '    </ul>',
            '  </div>',
            '  <div class="sg-formula">溫差合成誤差 等於 平方根(供水誤差平方 加上 回水誤差平方)；泵浦新功率 等於 原功率 乘以 (轉速比例) 乘以 (轉速比例) 乘以 (轉速比例)</div>',
            '  <div class="sg-stepper" data-sg-stepper="T6">',
            '    <div class="sg-step-tabs">',
            '      <button type="button" class="sg-step-btn is-active" data-sg-step-btn="1">Step 1：算兩支溫度計合成誤差</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="2">Step 2：比較 5.0°C 與 1.5°C 相對誤差</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="3">Step 3：算泵浦降速至 80% 省多少電</button>',
            '    </div>',
            '    <div class="sg-step-panel is-open" data-sg-step-panel="1">',
            '      <p><strong>Step 1 算式（冰水溫差）：</strong>供水溫度計誤差 ±0.2°C、回水溫度計誤差 ±0.2°C。兩者平方相加：0.04 加上 0.04 等於 0.08。將 0.08 開平方根，得到溫差絕對誤差為 <strong>±0.283°C</strong>。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="2">下一步：進入 Step 2 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="2">',
            '      <p><strong>Step 2 算式：</strong>當現場滿載溫差是標準 <strong>5.0°C</strong> 時，相對誤差 等於 0.283 除以 5.0 乘以 100% 等於 <strong>5.7%</strong>；但若發生低溫差症候群，實測溫差只剩 <strong>1.5°C</strong> 時，相對誤差 等於 0.283 除以 1.5 乘以 100%，直接暴衝至 <strong>18.9%</strong>（超過三倍誤差）！</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="3">下一步：進入 Step 3 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="3">',
            '      <p><strong>Step 3 算式（泵浦變頻）：</strong>一台 50 kW 的定頻冰水泵，加裝變頻器將轉速降到原本的 80%（0.8）。先算 0.8 乘以 0.8 乘以 0.8 等於 0.512。新功率 等於 50 乘以 0.512 等於 <strong>25.6 kW</strong>，理論節電率高達 <strong>48.8%</strong>（將近省一半電）！</p>',
            '    </div>',
            '  </div>',
            '  <div class="sg-calc" data-sg-calc="t6-utilities">',
            '    <div class="sg-calc-title">🧮 極簡試算器：冰水低溫差 RSS 誤差 ＋ 泵浦相似定律三次方</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>設計滿載溫差 (°C)</label><input type="number" data-sg-in="designDt" value="5.0" step="0.5" min="0.1"></div>',
            '      <div class="sg-field"><label>現場實測低溫差 (°C)</label><input type="number" data-sg-in="actualDt" value="1.5" step="0.1" min="0.1"></div>',
            '      <div class="sg-field"><label>單支溫度計誤差 (±°C)</label><input type="number" data-sg-in="sensorErr" value="0.2" step="0.05" min="0"></div>',
            '      <div class="sg-field"><label>泵浦原定頻功率 (kW)</label><input type="number" data-sg-in="baseKw" value="50" min="0"></div>',
            '      <div class="sg-field"><label>變頻降速後轉速比例 (%)</label><input type="number" data-sg-in="speedPct" value="80" min="1" max="120"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T6-A4',
          badge: '觀念演練',
          title: '觀念題淺顯互動情境演練（點擊選項即時批改）',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-drill-card" data-sg-question="T6-Q1">',
            '    <div class="sg-drill-q">情境 1：現場稽核時發現冰水主機的供水 7°C、回水只有 8.5°C（溫差僅 1.5°C），工程師說誤差一定很準確。這句話對嗎？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T6-Q1" data-sg-correct="false">A. 對，溫差越小代表冰水越冷，誤差越小</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T6-Q1" data-sg-correct="true">B. 錯！低溫差會讓溫度計的固定誤差（RSS）在除法後被嚴重放大，冷凍噸計算會失真</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T6-Q1" data-sg-correct="false">C. 只影響泵浦電費，不影響冷凍能力誤差</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T6-Q1" data-sg-msg="白話觀念提醒：溫度計本身的 ±0.2°C 誤差不會因為溫差變小而消失，當分母（溫差）從 5°C 掉到 1.5°C，相對誤差立刻放大三倍以上！"></div>',
            '  </div>',
            '  <div class="sg-drill-card" data-sg-question="T6-Q2">',
            '    <div class="sg-drill-q">情境 2：將一台閉迴路冰水泵浦的轉速從 100% 透過變頻器降到 50%，理論上它的耗電功率會變成原本的幾分之幾？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T6-Q2" data-sg-correct="false">A. 二分之一（50%）</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T6-Q2" data-sg-correct="false">B. 四分之一（25%）</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T6-Q2" data-sg-correct="true">C. 八分之一（12.5%），因為功率與轉速成三次方正比</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T6-Q2" data-sg-msg="白話觀念提醒：0.5 乘以 0.5 乘以 0.5 等於 0.125（12.5%），這就是變頻泵浦與風機這麼省電的物理秘密！但實務上若有靜壓水頭或管路阻力，實際節電率會略低於理論值。"></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        }
      ]
    }
  };

  var SG_HELPERS = {
    bind: function (container) {
      if (!container) return;
      injectStyles();

      // 每次呼叫都先重算一次容器內的極簡計算機，確保初始畫面就有數字
      var calcs = container.querySelectorAll('[data-sg-calc]');
      for (var i = 0; i < calcs.length; i++) {
        runCalc(calcs[i]);
      }

      if (container.dataset && container.dataset.sgBound === '1') {
        return;
      }
      if (container.dataset) {
        container.dataset.sgBound = '1';
      }

      container.addEventListener('click', function (evt) {
        var target = evt.target;
        if (!target || !target.closest) return;

        // 1. Step 1 -> 2 -> 3 互動分頁按鈕
        var stepBtn = target.closest('[data-sg-step-btn]');
        if (stepBtn && container.contains(stepBtn)) {
          var stepper = stepBtn.closest('[data-sg-stepper]');
          if (!stepper) return;
          var stepId = stepBtn.getAttribute('data-sg-step-btn');
          activateStep(stepper, stepId);
          return;
        }

        // 1b. 「下一步：進入 Step N」按鈕
        var nextBtn = target.closest('[data-sg-step-next]');
        if (nextBtn && container.contains(nextBtn)) {
          var stepper2 = nextBtn.closest('[data-sg-stepper]');
          if (!stepper2) return;
          var nextId = nextBtn.getAttribute('data-sg-step-next');
          activateStep(stepper2, nextId);
          return;
        }

        // 2. 觀念題淺顯互動情境演練 (data-sg-drill)
        var drillBtn = target.closest('[data-sg-drill]');
        if (drillBtn && container.contains(drillBtn)) {
          var qId = drillBtn.getAttribute('data-sg-drill');
          var card = drillBtn.closest('[data-sg-question="' + qId + '"]') || container;
          var allBtns = card.querySelectorAll('[data-sg-drill="' + qId + '"]');
          for (var j = 0; j < allBtns.length; j++) {
            allBtns[j].classList.remove('is-correct', 'is-wrong');
            if (allBtns[j].getAttribute('data-sg-correct') === 'true') {
              allBtns[j].classList.add('is-correct');
            }
          }
          var isRight = drillBtn.getAttribute('data-sg-correct') === 'true';
          if (!isRight) {
            drillBtn.classList.add('is-wrong');
          }
          var fb = card.querySelector('[data-sg-feedback="' + qId + '"]');
          if (fb) {
            var msg = fb.getAttribute('data-sg-msg') || '';
            fb.classList.remove('is-ok', 'is-err');
            fb.classList.add('is-open', isRight ? 'is-ok' : 'is-err');
            fb.innerHTML = (isRight ? '✅ <strong>答對了！</strong> ' : '❌ <strong>再想一下！</strong> ') + msg;
          }
        }
      });

      var onCalcInput = function (evt) {
        var target = evt.target;
        if (!target || !target.closest) return;
        var calcEl = target.closest('[data-sg-calc]');
        if (calcEl && container.contains(calcEl)) {
          runCalc(calcEl);
        }
      };

      container.addEventListener('input', onCalcInput);
      container.addEventListener('change', onCalcInput);
    }
  };

  function activateStep(stepper, stepId) {
    var btns = stepper.querySelectorAll('[data-sg-step-btn]');
    var panels = stepper.querySelectorAll('[data-sg-step-panel]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('is-active', btns[i].getAttribute('data-sg-step-btn') === stepId);
    }
    for (var k = 0; k < panels.length; k++) {
      panels[k].classList.toggle('is-open', panels[k].getAttribute('data-sg-step-panel') === stepId);
    }
  }

  global.IPMVP_STUDY_GUIDES = IPMVP_STUDY_GUIDES;
  global.SG_HELPERS = SG_HELPERS;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      IPMVP_STUDY_GUIDES: IPMVP_STUDY_GUIDES,
      SG_HELPERS: SG_HELPERS
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
