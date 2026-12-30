(function (global) {
  'use strict';

  var STYLE_ID = 'ipmvp-sg-inline-styles';

  function injectStyles() {
    if (typeof document === 'undefined') return;
    if (document.getElementById(STYLE_ID)) return;

    var css = [
      '.sg-wrap { font-family: "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif; color: var(--slate-900, #0F172A); line-height: 1.7; max-width: 100%; box-sizing: border-box; font-weight: 600; }',
      '.sg-wrap *, .sg-wrap *::before, .sg-wrap *::after { box-sizing: border-box; }',
      '.sg-box { background: #F8FAFC; border: 1px solid var(--slate-200, #E2E8F0); border-radius: 12px; padding: 14px 16px; margin: 12px 0; }',
      '.sg-box-blue { background: #EFF6FF; border-left: 4px solid var(--blue-mid, #1D4ED8); }',
      '.sg-box-green { background: #F0FDF4; border-left: 4px solid var(--green-mid, #166534); }',
      '.sg-box-amber { background: #FFFBEB; border-left: 4px solid var(--amber-warn, #B45309); }',
      '.sg-box-red { background: #FEF2F2; border-left: 4px solid #DC2626; }',
      '.sg-box-title { font-weight: 800; font-size: 1rem; margin: 0 0 8px 0; color: var(--slate-900, #0F172A); }',
      '.sg-grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 12px; margin: 10px 0; }',
      '.sg-grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px; margin: 10px 0; }',
      '.sg-card { background: #FFFFFF; border: 1px solid var(--slate-200, #E2E8F0); border-radius: 10px; padding: 12px 14px; }',
      '.sg-card h4 { margin: 0 0 6px 0; font-size: 0.96rem; color: var(--blue-dark, #1E3A8A); font-weight: 800; }',
      '.sg-badge { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 0.78rem; font-weight: 700; background: var(--blue-soft, #DBEAFE); color: var(--blue-dark, #1E3A8A); white-space: nowrap; margin-right: 6px; }',
      '.sg-badge-green { background: var(--green-soft, #DCFCE7); color: var(--green-dark, #14532D); }',
      '.sg-badge-amber { background: var(--amber-soft, #FEF3C7); color: var(--amber-warn, #B45309); }',
      '.sg-table-wrap { width: 100%; overflow-x: auto; margin: 10px 0; -webkit-overflow-scrolling: touch; }',
      '.sg-table { width: 100%; border-collapse: collapse; font-size: 0.9rem; background: #FFFFFF; min-width: 480px; }',
      '.sg-table th, .sg-table td { border: 1px solid var(--slate-200, #E2E8F0); padding: 8px 10px; text-align: left; vertical-align: top; }',
      '.sg-table th { background: var(--slate-100, #F1F5F9); font-weight: 800; color: var(--slate-900, #0F172A); }',
      '.sg-formula { background: #FFFFFF; border: 1px dashed #94A3B8; border-radius: 10px; padding: 10px 14px; margin: 10px 0; font-weight: 700; color: var(--blue-dark, #1E3A8A); }',
      '.sg-stepper { background: #FFFFFF; border: 1px solid var(--slate-200, #E2E8F0); border-radius: 12px; padding: 14px; margin: 12px 0; }',
      '.sg-step-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }',
      '.sg-step-btn { border: 1px solid #CBD5E1; background: #F8FAFC; color: var(--slate-700, #334155); border-radius: 8px; padding: 7px 12px; font-size: 0.88rem; font-weight: 700; cursor: pointer; transition: all 0.15s ease; }',
      '.sg-step-btn:hover { background: #EFF6FF; border-color: #93C5FD; }',
      '.sg-step-btn.is-active { background: var(--blue-mid, #1D4ED8); color: #FFFFFF; border-color: var(--blue-mid, #1D4ED8); }',
      '.sg-step-panel { display: none; background: #F8FAFC; border: 1px solid var(--slate-200, #E2E8F0); border-radius: 10px; padding: 12px 14px; }',
      '.sg-step-panel.is-open { display: block; }',
      '.sg-step-next { margin-top: 10px; background: var(--green-mid, #166534); color: #FFFFFF; border: none; border-radius: 8px; padding: 6px 12px; font-size: 0.86rem; font-weight: 700; cursor: pointer; }',
      '.sg-step-next:hover { opacity: 0.92; }',
      '.sg-tabs { background: #FFFFFF; border: 1px solid var(--slate-200, #E2E8F0); border-radius: 12px; padding: 14px; margin: 12px 0; }',
      '.sg-tab-bar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }',
      '.sg-tab-btn { border: 1px solid #CBD5E1; background: #F8FAFC; color: var(--slate-700, #334155); border-radius: 8px; padding: 7px 12px; font-size: 0.88rem; font-weight: 700; cursor: pointer; }',
      '.sg-tab-btn.is-active { background: #0F766E; color: #FFFFFF; border-color: #0F766E; }',
      '.sg-tab-panel { display: none; background: #F8FAFC; border: 1px solid var(--slate-200, #E2E8F0); border-radius: 10px; padding: 12px 14px; }',
      '.sg-tab-panel.is-open { display: block; }',
      '.sg-calc { background: #F0FDF4; border: 1px solid #BBF7D0; border-radius: 12px; padding: 14px 16px; margin: 14px 0; }',
      '.sg-calc-title { font-weight: 800; font-size: 1rem; color: var(--green-dark, #14532D); margin: 0 0 10px 0; }',
      '.sg-calc-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 10px; }',
      '.sg-field label { display: block; font-size: 0.84rem; font-weight: 700; color: var(--slate-700, #334155); margin-bottom: 4px; }',
      '.sg-field input, .sg-field select { width: 100%; padding: 8px 10px; border: 1px solid #CBD5E1; border-radius: 8px; font-size: 0.94rem; background: #FFFFFF; color: var(--slate-900, #0F172A); font-weight: 600; }',
      '.sg-field input[type="range"] { padding: 4px 0; border: none; background: transparent; }',
      '.sg-calc-out { margin-top: 12px; background: #FFFFFF; border: 1px solid #86EFAC; border-radius: 10px; padding: 10px 14px; font-size: 0.94rem; }',
      '.sg-calc-warn { color: #B91C1C; font-weight: 700; }',
      '.sg-svg-box { margin-top: 10px; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 10px; padding: 10px; overflow: hidden; }',
      '.sg-svg-box svg { width: 100%; height: auto; display: block; }',
      '.sg-drill-card { background: #FFFFFF; border: 1px solid var(--slate-200, #E2E8F0); border-radius: 12px; padding: 14px 16px; margin: 12px 0; }',
      '.sg-drill-q { font-weight: 700; margin: 0 0 10px 0; color: var(--slate-900, #0F172A); }',
      '.sg-drill-opts { display: grid; gap: 8px; }',
      '.sg-drill-btn { text-align: left; width: 100%; padding: 10px 12px; border: 1px solid #CBD5E1; border-radius: 8px; background: #F8FAFC; color: var(--slate-900, #0F172A); font-size: 0.92rem; font-weight: 600; cursor: pointer; transition: all 0.15s ease; }',
      '.sg-drill-btn:hover { background: #EFF6FF; border-color: #93C5FD; }',
      '.sg-drill-btn.is-correct { background: #DCFCE7; border-color: #16A34A; color: #14532D; font-weight: 700; }',
      '.sg-drill-btn.is-wrong { background: #FEE2E2; border-color: #DC2626; color: #7F1D1D; font-weight: 700; }',
      '.sg-drill-fb { display: none; margin-top: 10px; padding: 10px 12px; border-radius: 8px; font-size: 0.92rem; }',
      '.sg-drill-fb.is-open { display: block; }',
      '.sg-drill-fb.is-ok { background: #F0FDF4; border: 1px solid #86EFAC; color: #14532D; }',
      '.sg-drill-fb.is-err { background: #FEF2F2; border: 1px solid #FCA5A5; color: #7F1D1D; }',
      '.sg-nb-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin: 10px 0 4px 0; }',
      '.sg-nb-btn { display: inline-flex; align-items: center; gap: 6px; padding: 7px 13px; border-radius: 9px; border: 1px solid #1E40AF; background: linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%); color: #1E3A8A; font-size: 0.86rem; font-weight: 800; cursor: pointer; transition: all 0.2s ease; }',
      '.sg-nb-btn:hover { background: #1D4ED8; color: #FFFFFF; border-color: #1D4ED8; }',
      '.sg-quick-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }',
      '.sg-quick-btn { padding: 4px 10px; border-radius: 999px; border: 1px solid #CBD5E1; background: #FFFFFF; color: #334155; font-size: 0.8rem; font-weight: 700; cursor: pointer; transition: all 0.15s ease; }',
      '.sg-quick-btn:hover { background: #EFF6FF; border-color: #60A5FA; color: #1E3A8A; }',
      '.sg-nb-toast { position: fixed; right: 16px; bottom: 16px; z-index: 9999; max-width: 360px; background: #0F172A; color: #F8FAFC; padding: 12px 16px; border-radius: 12px; font-size: 0.88rem; font-weight: 700; box-shadow: 0 10px 25px rgba(15, 23, 42, 0.28); border-left: 4px solid #38BDF8; }'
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

  function strVal(calcEl, name) {
    var input = calcEl.querySelector('[data-sg-in="' + name + '"]');
    return input ? String(input.value || '') : '';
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

    if (type === 't1-dynamic') {
      var temp = numVal(calcEl, 'temp');
      var prod = numVal(calcEl, 'prod');
      var repUse = numVal(calcEl, 'repUse');
      var nra = numVal(calcEl, 'nra');
      if ([temp, prod, repUse, nra].some(function (v) { return !Number.isFinite(v); })) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 請輸入有效數字。</span>';
        return;
      }
      var tempLabel = calcEl.querySelector('[data-sg-lbl="temp"]');
      var prodLabel = calcEl.querySelector('[data-sg-lbl="prod"]');
      var repLabel = calcEl.querySelector('[data-sg-lbl="repUse"]');
      if (tempLabel) tempLabel.textContent = fmt(temp, 0) + ' °C';
      if (prodLabel) prodLabel.textContent = fmt(prod, 0) + ' %';
      if (repLabel) repLabel.textContent = fmt(repUse, 0) + ' kWh';

      var staticBase = 100000;
      var routineAdj = (temp - 26) * 2200 + (prod - 100) * 650;
      var adjBase = Math.max(1000, staticBase + routineAdj + nra);
      var avoided = adjBase - repUse;
      var rate = (avoided / adjBase) * 100;
      var co2 = (avoided * 0.466) / 1000;

      // 繪製 6 個月動態曲線（隨氣溫與產量滑桿重繪平行宇宙基準線與實測點距離）
      var weights = [0.88, 0.94, 1.02, 1.10, 1.06, 0.98];
      var labels = ['5月', '6月', '7月', '8月', '9月', '10月'];
      var staticPts = [];
      var adjPts = [];
      var repPts = [];
      var maxVal = Math.max(staticBase * 1.15, adjBase * 1.15, repUse * 1.15, 145000);
      var minVal = Math.min(staticBase * 0.7, adjBase * 0.7, repUse * 0.7, 50000);
      var span = Math.max(20000, maxVal - minVal);
      var mapX = function (idx) { return 48 + idx * 74; };
      var mapY = function (v) { return 146 - ((v - minVal) / span) * 116; };

      for (var p = 0; p < weights.length; p++) {
        var w = weights[p];
        var vStatic = staticBase * w;
        var vAdj = adjBase * w;
        var vRep = repUse * w;
        staticPts.push(mapX(p).toFixed(1) + ',' + mapY(vStatic).toFixed(1));
        adjPts.push(mapX(p).toFixed(1) + ',' + mapY(vAdj).toFixed(1));
        repPts.push(mapX(p).toFixed(1) + ',' + mapY(vRep).toFixed(1));
      }

      // 陰影多邊形（調整後基準線與實測點之間的規避能源面積）
      var areaPts = adjPts.concat(repPts.slice().reverse()).join(' ');
      var peakX = mapX(3).toFixed(1);
      var peakAdjY = mapY(adjBase * weights[3]).toFixed(1);
      var peakRepY = mapY(repUse * weights[3]).toFixed(1);
      var midPeakY = ((parseFloat(peakAdjY) + parseFloat(peakRepY)) / 2).toFixed(1);

      var dotsHtml = '';
      var xLabelsHtml = '';
      for (var d = 0; d < weights.length; d++) {
        var cx = mapX(d).toFixed(1);
        var cyAdj = mapY(adjBase * weights[d]).toFixed(1);
        var cyRep = mapY(repUse * weights[d]).toFixed(1);
        dotsHtml += '<circle cx="' + cx + '" cy="' + cyAdj + '" r="3.5" fill="#1D4ED8"></circle>';
        dotsHtml += '<circle cx="' + cx + '" cy="' + cyRep + '" r="3.5" fill="#16A34A"></circle>';
        xLabelsHtml += '<text x="' + cx + '" y="166" font-size="10.5" font-weight="700" fill="#475569" text-anchor="middle">' + labels[d] + '</text>';
      }

      out.innerHTML = [
        '<div class="sg-svg-box">',
        '  <svg viewBox="0 0 460 184" role="img" aria-label="平行宇宙基準線與規避能源動態曲線圖">',
        '    <line x1="40" y1="22" x2="40" y2="152" stroke="#CBD5E1" stroke-width="1.2"></line>',
        '    <line x1="40" y1="152" x2="438" y2="152" stroke="#CBD5E1" stroke-width="1.2"></line>',
        '    <polygon points="' + areaPts + '" fill="' + (avoided >= 0 ? 'rgba(22, 163, 74, 0.16)' : 'rgba(220, 38, 38, 0.16)') + '"></polygon>',
        '    <polyline fill="none" stroke="#94A3B8" stroke-width="2" stroke-dasharray="5,4" points="' + staticPts.join(' ') + '"></polyline>',
        '    <polyline fill="none" stroke="#1D4ED8" stroke-width="2.8" points="' + adjPts.join(' ') + '"></polyline>',
        '    <polyline fill="none" stroke="#16A34A" stroke-width="2.8" points="' + repPts.join(' ') + '"></polyline>',
        '    <line x1="' + peakX + '" y1="' + peakAdjY + '" x2="' + peakX + '" y2="' + peakRepY + '" stroke="' + (avoided >= 0 ? '#15803D' : '#B91C1C') + '" stroke-width="2" stroke-dasharray="3,2"></line>',
        '    <rect x="' + (parseFloat(peakX) + 6).toFixed(1) + '" y="' + (parseFloat(midPeakY) - 11).toFixed(1) + '" width="132" height="22" rx="6" fill="#FFFFFF" stroke="#86EFAC"></rect>',
        '    <text x="' + (parseFloat(peakX) + 12).toFixed(1) + '" y="' + (parseFloat(midPeakY) + 4).toFixed(1) + '" font-size="10.5" font-weight="800" fill="' + (avoided >= 0 ? '#166534' : '#B91C1C') + '">規避距離 ' + fmt(avoided, 0) + ' kWh</text>',
        dotsHtml,
        xLabelsHtml,
        '    <rect x="44" y="4" width="12" height="3" fill="#94A3B8"></rect><text x="60" y="9" font-size="10" font-weight="700" fill="#64748B">靜態基準</text>',
        '    <rect x="122" y="4" width="12" height="3" fill="#1D4ED8"></rect><text x="138" y="9" font-size="10" font-weight="700" fill="#1E3A8A">平行宇宙基準 (' + fmt(adjBase, 0) + ')</text>',
        '    <rect x="275" y="4" width="12" height="3" fill="#16A34A"></rect><text x="291" y="9" font-size="10" font-weight="700" fill="#166534">實測用電 (' + fmt(repUse, 0) + ')</text>',
        '  </svg>',
        '</div>',
        '<div><strong>例行調整（氣溫與產量影響）：</strong>' + (routineAdj >= 0 ? '＋' : '') + fmt(routineAdj, 0) + ' kWh ｜ <strong>非例行調整（NRA）：</strong>' + (nra >= 0 ? '＋' : '') + fmt(nra, 0) + ' kWh</div>',
        '<div><strong>真實規避能源使用：</strong><span style="color:' + (avoided >= 0 ? '#166534' : '#B91C1C') + ';font-weight:800;">' + fmt(avoided, 0) + ' kWh</span>（節電率 ' + fmt(rate, 1) + '% ｜ 約減碳 <strong>' + fmt(co2, 2) + ' 公噸二氧化碳當量</strong>，係數 0.466）</div>'
      ].join('\n');
      return;
    }

    if (type === 't2-decision') {
      var scope = strVal(calcEl, 'scope');
      var baseline = strVal(calcEl, 'baseline');
      var pct = strVal(calcEl, 'pct');
      var param = strVal(calcEl, 'param');
      var rec = '';
      var reason = '';
      if (baseline === 'no') {
        rec = 'Option D（校準模擬：eQUEST / EnergyPlus）';
        reason = '因為新建建築或深度改造缺少可用歷史基準期數據，必須先用電腦物理模型建立虛擬基準線，再以實測電表進行校準。';
      } else if (scope === 'whole' && pct === 'high') {
        rec = 'Option C（全廠／全棟總表＋迴歸分析）';
        reason = '全廠多項設備同時改善且節電率達 10% 以上，訊號大於雜訊，直接用台電總表建立氣候／產量迴歸模型最省錢有效。';
      } else if (scope === 'whole' && pct === 'low') {
        rec = '不建議 Option C，應改採 Option A 或 Option B（改裝隔離）';
        reason = '全廠總表節電率低於 10% 時，節電訊號容易被天氣或產量雜訊淹沒，必須把量測邊界縮小到單一改善系統。';
      } else if (param === 'stable') {
        rec = 'Option A（改裝隔離：關鍵參數實測＋約定值）';
        reason = '如 LED 照明汰換，只要抽樣實測關鍵參數（瓦數），運轉時數可採雙方同意的約定值（Stipulated），大幅降低 M&V 成本。';
      } else {
        rec = 'Option B（改裝隔離：全參數連續或定期實測）';
        reason = '如冰水主機加裝變頻器，負載與運轉時數隨時在變動，不可用約定值，必須對功率與運轉參數進行連續實測。';
      }
      out.innerHTML = [
        '<div><strong>最佳建議選項：</strong><span style="color:#1E3A8A;font-weight:800;">' + rec + '</span></div>',
        '<div><strong>判定理由：</strong>' + reason + '</div>'
      ].join('');
      return;
    }

    if (type === 't2-util-load') {
      var hvacKw = numVal(calcEl, 'hvacKw');
      var airKw = numVal(calcEl, 'airKw');
      var pumpKw = numVal(calcEl, 'pumpKw');
      var lightKw = numVal(calcEl, 'lightKw');
      var otherKw = numVal(calcEl, 'otherKw');
      if ([hvacKw, airKw, pumpKw, lightKw, otherKw].some(function (v) { return !Number.isFinite(v); })) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 請輸入有效數字。</span>';
        return;
      }
      var lblMap = { hvacKw: hvacKw, airKw: airKw, pumpKw: pumpKw, lightKw: lightKw, otherKw: otherKw };
      Object.keys(lblMap).forEach(function (k) {
        var el = calcEl.querySelector('[data-sg-lbl="' + k + '"]');
        if (el) el.textContent = fmt(lblMap[k], 0) + ' kW';
      });
      var totalKw = Math.max(1, hvacKw + airKw + pumpKw + lightKw + otherKw);
      var items = [
        { name: '空調冰水主機', kw: hvacKw, color: '#2563EB', opt: 'Option B（全參數實測）' },
        { name: '空壓機系統', kw: airKw, color: '#0D9488', opt: 'Option B（比功率實測）' },
        { name: '泵浦與風機', kw: pumpKw, color: '#7C3AED', opt: 'Option B（三次方變頻）' },
        { name: '照明系統', kw: lightKw, color: '#D97706', opt: 'Option A（抽樣＋約定值）' },
        { name: '製程／其他', kw: otherKw, color: '#64748B', opt: 'Option C（總表迴歸基線）' }
      ];
      var svgBars = '';
      var stackedX = 20;
      var stackedW = 420;
      for (var u = 0; u < items.length; u++) {
        var it = items[u];
        var pct = (it.kw / totalKw) * 100;
        var segW = (it.kw / totalKw) * stackedW;
        var yPos = 42 + u * 24;
        var barW = (it.kw / totalKw) * 240;
        if (segW > 0.5) {
          svgBars += '<rect x="' + stackedX.toFixed(1) + '" y="10" width="' + segW.toFixed(1) + '" height="16" fill="' + it.color + '"></rect>';
          stackedX += segW;
        }
        svgBars += [
          '<text x="20" y="' + (yPos + 12) + '" font-size="11" font-weight="700" fill="#1E293B">' + it.name + '</text>',
          '<rect x="122" y="' + yPos + '" width="240" height="14" rx="4" fill="#F1F5F9"></rect>',
          '<rect x="122" y="' + yPos + '" width="' + Math.max(2, barW).toFixed(1) + '" height="14" rx="4" fill="' + it.color + '"></rect>',
          '<text x="368" y="' + (yPos + 11) + '" font-size="10.5" font-weight="800" fill="#0F172A">' + fmt(pct, 1) + '% (' + fmt(it.kw, 0) + ' kW)</text>'
        ].join('');
      }
      var maxSys = items.slice().sort(function (a, b) { return b.kw - a.kw; })[0];
      out.innerHTML = [
        '<div class="sg-svg-box">',
        '  <svg viewBox="0 0 460 164" role="img" aria-label="五大公用系統動態負載分配圖">',
        svgBars,
        '  </svg>',
        '</div>',
        '<div><strong>全廠五大系統總負載：</strong>' + fmt(totalKw, 0) + ' kW（' + (totalKw > 800 ? '<span style="color:#B45309;font-weight:800;">超過 800 kW：屬《能源管理法》強制設置能管員大用戶</span>' : '未達 800 kW 門檻') + '）</div>',
        '<div><strong>最大耗能熱點（SEU）：</strong><span style="color:#1E3A8A;font-weight:800;">' + maxSys.name + '</span>（佔 ' + fmt((maxSys.kw / totalKw) * 100, 1) + '%）➔ 建議優先採用 <strong>' + maxSys.opt + '</strong></div>'
      ].join('\n');
      return;
    }

    if (type === 't2-fpc') {
      var popN = numVal(calcEl, 'popN');
      var zVal = numVal(calcEl, 'zVal');
      var cv = numVal(calcEl, 'cv');
      var err = numVal(calcEl, 'err');
      var lampW = numVal(calcEl, 'lampW');
      var chillerCop = numVal(calcEl, 'chillerCop');
      if ([popN, zVal, cv, err, lampW, chillerCop].some(function (v) { return !Number.isFinite(v); })) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 請輸入有效數字。</span>';
        return;
      }
      if (popN < 1 || zVal <= 0 || cv <= 0 || err <= 0 || lampW < 0 || chillerCop <= 0) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 母體總數需大於等於 1，且 Z 值、CV、誤差與空調 COP 必須大於 0。</span>';
        return;
      }
      var n0 = Math.pow((zVal * cv) / err, 2);
      var denom = popN + n0 - 1;
      var nFpc = denom > 0 ? Math.ceil((popN * n0) / denom) : Math.ceil(n0);
      if (nFpc > popN) nFpc = Math.floor(popN);
      var hvacBonus = lampW / chillerCop;
      out.innerHTML = [
        '<div><strong>無限母體基準樣本數（n0）：</strong>' + fmt(n0, 1) + ' 盞（無條件進位為 ' + Math.ceil(n0) + ' 盞）</div>',
        '<div><strong>FPC 有限母體修正抽樣數（n）：</strong><span style="color:#166534;font-weight:800;">' + nFpc + ' 盞</span>（總母體 ' + Math.floor(popN) + ' 盞）</div>',
        '<div><strong>照明減熱對空調互動效應紅利：</strong>照明每省下 ' + fmt(lampW, 1) + ' kW 發熱，空調（COP ' + fmt(chillerCop, 1) + '）可額外少耗電 <span style="color:#166534;font-weight:800;">' + fmt(hvacBonus, 2) + ' kW</span>！</div>'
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
          ? '落在 3% 至 10% 之間：符合 IPMVP 預算低於節能收益 10% 的黃金原則。'
          : '高於 10%：M&V 成本過高，違反 IPMVP 成本效益原則，建議改採 Option A 或簡化邊界。');
      out.innerHTML = [
        '<div><strong>方和根總合成誤差（SRSS）：</strong><span style="color:#166534;font-weight:800;">±' + fmt(srss, 2) + '%</span>（直接相加會高估成 ±' + fmt(linearSum, 2) + '%）</div>',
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
        : '節電率（' + fmt(savePct, 1) + '%）小於或接近模型誤差，節電成果容易被雜訊淹沒！';

      // SVG 門檻條：CV(RMSE) 0~30%（15% 紅線）、NMBE -10%~+10%（±5% 綠區）
      var cvBarW = Math.min(260, Math.max(4, (cvRmse / 30) * 260));
      var cvLimitX = 145 + (15 / 30) * 260;
      var nmbeClamped = Math.max(-10, Math.min(10, nmbe));
      var nmbeDotX = 145 + ((nmbeClamped + 10) / 20) * 260;
      var nmbeZoneX = 145 + (5 / 20) * 260;
      var nmbeZoneW = (10 / 20) * 260;

      out.innerHTML = [
        '<div class="sg-svg-box">',
        '  <svg viewBox="0 0 460 112" role="img" aria-label="ASHRAE 14 統計檢定 SVG 視覺化門檻條">',
        '    <text x="8" y="25" font-size="11" font-weight="800" fill="#1E293B">CV(RMSE) 門檻 ≤ 15%</text>',
        '    <rect x="145" y="12" width="260" height="16" rx="4" fill="#F1F5F9"></rect>',
        '    <rect x="145" y="12" width="' + (15 / 30 * 260).toFixed(1) + '" height="16" rx="4" fill="#DCFCE7"></rect>',
        '    <rect x="145" y="12" width="' + cvBarW.toFixed(1) + '" height="16" rx="4" fill="' + (cvPass ? '#16A34A' : '#DC2626') + '"></rect>',
        '    <line x1="' + cvLimitX.toFixed(1) + '" y1="8" x2="' + cvLimitX.toFixed(1) + '" y2="33" stroke="#B91C1C" stroke-width="2" stroke-dasharray="3,2"></line>',
        '    <text x="412" y="24" font-size="11" font-weight="800" fill="' + (cvPass ? '#166534' : '#B91C1C') + '">' + fmt(cvRmse, 1) + '%</text>',
        '    <text x="8" y="68" font-size="11" font-weight="800" fill="#1E293B">NMBE 門檻 ±5%</text>',
        '    <rect x="145" y="55" width="260" height="16" rx="4" fill="#FEE2E2"></rect>',
        '    <rect x="' + nmbeZoneX.toFixed(1) + '" y="55" width="' + nmbeZoneW.toFixed(1) + '" height="16" fill="#DCFCE7"></rect>',
        '    <line x1="' + (145 + 130) + '" y1="51" x2="' + (145 + 130) + '" y2="75" stroke="#64748B" stroke-width="1.5"></line>',
        '    <circle cx="' + nmbeDotX.toFixed(1) + '" cy="63" r="6" fill="' + (nmbePass ? '#16A34A' : '#DC2626') + '" stroke="#FFFFFF" stroke-width="1.5"></circle>',
        '    <text x="412" y="67" font-size="11" font-weight="800" fill="' + (nmbePass ? '#166534' : '#B91C1C') + '">' + (nmbe >= 0 ? '+' : '') + fmt(nmbe, 1) + '%</text>',
        '    <text x="145" y="96" font-size="10" font-weight="700" fill="#64748B">-10%</text>',
        '    <text x="' + (145 + 130) + '" y="96" font-size="10" font-weight="700" fill="#166534" text-anchor="middle">0%（±5% 合格綠區）</text>',
        '    <text x="405" y="96" font-size="10" font-weight="700" fill="#64748B" text-anchor="end">+10%</text>',
        '  </svg>',
        '</div>',
        '<div><strong>CV(RMSE) 離散度：</strong>' + fmt(cvRmse, 2) + '% ➔ ' + (cvPass ? '<span style="color:#166534;font-weight:800;">通過月度門檻（小於等於 15%）</span>' : '<span style="color:#B91C1C;font-weight:800;">超過 15% 門檻，模型離散度偏高</span>') + '</div>',
        '<div><strong>NMBE 平均偏差：</strong>' + fmt(nmbe, 2) + '% ➔ ' + (nmbePass ? '<span style="color:#166534;font-weight:800;">通過 ±5% 門檻（無系統性偏差）</span>' : '<span style="color:#B91C1C;font-weight:800;">超出 ±5% 門檻，有系統性高估或低估</span>') + '</div>',
        '<div><strong>訊號判讀：</strong>' + signalHint + '</div>'
      ].join('');
      return;
    }

    if (type === 't4-sampling') {
      var pop = numVal(calcEl, 'pop');
      var z = numVal(calcEl, 'z');
      var cvS = numVal(calcEl, 'cvS');
      var prec = numVal(calcEl, 'prec');
      var meanVal = numVal(calcEl, 'meanVal');
      if ([pop, z, cvS, prec, meanVal].some(function (v) { return !Number.isFinite(v); })) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 請輸入有效數字。</span>';
        return;
      }
      if (pop < 1 || z <= 0 || cvS <= 0 || prec <= 0 || meanVal <= 0) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 數值皆須大於 0。</span>';
        return;
      }
      var n0 = Math.pow((z * cvS) / prec, 2);
      var nFpc = Math.min(Math.floor(pop), Math.ceil((pop * n0) / (pop + n0 - 1)));
      var se = (cvS * meanVal) / Math.sqrt(Math.max(1, nFpc));
      var fpcFactor = pop > 1 ? Math.sqrt((pop - nFpc) / (pop - 1)) : 1;
      var ciHalf = z * se * fpcFactor;
      var relCiPct = (ciHalf / meanVal) * 100;
      var maxSamp = Math.max(pop, n0, 1);
      var wN0 = Math.min(250, Math.max(6, (n0 / maxSamp) * 250));
      var wFpc = Math.min(250, Math.max(6, (nFpc / maxSamp) * 250));
      var savedSamples = Math.max(0, Math.ceil(n0) - nFpc);

      out.innerHTML = [
        '<div class="sg-svg-box">',
        '  <svg viewBox="0 0 460 88" role="img" aria-label="90/10 抽樣與 FPC 省下台數視覺化條">',
        '    <text x="8" y="23" font-size="11" font-weight="700" fill="#475569">無限母體基準 n0</text>',
        '    <rect x="135" y="10" width="250" height="16" rx="4" fill="#F1F5F9"></rect>',
        '    <rect x="135" y="10" width="' + wN0.toFixed(1) + '" height="16" rx="4" fill="#94A3B8"></rect>',
        '    <text x="392" y="22" font-size="11" font-weight="800" fill="#334155">' + fmt(n0, 1) + ' 台</text>',
        '    <text x="8" y="55" font-size="11" font-weight="800" fill="#166534">FPC 修正抽樣 n</text>',
        '    <rect x="135" y="42" width="250" height="16" rx="4" fill="#F1F5F9"></rect>',
        '    <rect x="135" y="42" width="' + wFpc.toFixed(1) + '" height="16" rx="4" fill="#16A34A"></rect>',
        '    <text x="392" y="54" font-size="11" font-weight="800" fill="#166534">' + nFpc + ' 台（省 ' + savedSamples + ' 台）</text>',
        '    <text x="135" y="78" font-size="10.5" font-weight="700" fill="#1E3A8A">母體總數 N ＝ ' + Math.floor(pop) + ' 台 ｜ 相對誤差 ±' + fmt(relCiPct, 1) + '%</text>',
        '  </svg>',
        '</div>',
        '<div><strong>基準樣本數（n0）：</strong>' + fmt(n0, 1) + '（90/10 與 CV 等於 0.5 時為 68）</div>',
        '<div><strong>FPC 修正後抽樣數（n）：</strong><span style="color:#166534;font-weight:800;">' + nFpc + ' 台</span>（相較 n0 省下 ' + savedSamples + ' 台量測工時）</div>',
        '<div><strong>90% 信賴區間範圍：</strong>平均值 ' + fmt(meanVal, 2) + ' ± ' + fmt(ciHalf, 2) + '（相對誤差 ±' + fmt(relCiPct, 1) + '%）</div>'
      ].join('');
      return;
    }

    if (type === 't4-cusum') {
      var m1 = numVal(calcEl, 'm1');
      var m2 = numVal(calcEl, 'm2');
      var m3 = numVal(calcEl, 'm3');
      var fsuSave = numVal(calcEl, 'fsuSave');
      var fsuUnc = numVal(calcEl, 'fsuUnc');
      if ([m1, m2, m3, fsuSave, fsuUnc].some(function (v) { return !Number.isFinite(v); })) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 請輸入有效數字。</span>';
        return;
      }
      if (fsuSave <= 0 || fsuUnc < 0) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 節電量需大於 0，不確定度不可為負。</span>';
        return;
      }
      var c1 = m1;
      var c2 = c1 + m2;
      var c3 = c2 + m3;
      var fsuPct = (fsuUnc / fsuSave) * 100;
      var fsuOk = fsuPct <= 50;
      var trend = c3 < -2000
        ? '累積和持續向下（代表省電量持續累積，節能成效穩定發酵）！'
        : (c3 > 2000
          ? '累積和持續向上（代表實際用電高於基準線，請檢查設備異常或負載增加）！'
          : '累積和在零點附近波動（代表用電行為與基準期一致，尚未偏離）。');
      out.innerHTML = [
        '<div><strong>CUSUM 累積和軌跡：</strong>第 1 月 ' + fmt(c1, 0) + ' ➔ 第 2 月 ' + fmt(c2, 0) + ' ➔ 第 3 月 <strong>' + fmt(c3, 0) + ' kWh</strong></div>',
        '<div><strong>CUSUM 趨勢診斷：</strong>' + trend + '</div>',
        '<div><strong>FSU 相對節能不確定度：</strong>' + fmt(fsuPct, 1) + '% ➔ ' + (fsuOk ? '<span style="color:#166534;font-weight:800;">小於等於 50%（統計上具顯著節能成效）</span>' : '<span style="color:#B91C1C;font-weight:800;">超過 50%（雜訊過大，節能成效不具統計顯著性）</span>') + '</div>'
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
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 基準線預測需大於 0，新增與減少負載請填非負數。</span>';
        return;
      }
      var netNra = addLoad - dropLoad;
      var adjBaseline = predBase + netNra;
      var trueSavings = adjBaseline - repActual;
      var naiveSavings = predBase - repActual;
      out.innerHTML = [
        '<div><strong>淨非例行調整量（NRA）：</strong>' + (netNra >= 0 ? '＋' : '') + fmt(netNra, 0) + ' kWh（新增負載 ＋' + fmt(addLoad, 0) + ' 減去 空置拆除 －' + fmt(dropLoad, 0) + '）</div>',
        '<div><strong>調整後基準線：</strong>' + fmt(adjBaseline, 0) + ' kWh</div>',
        '<div><strong>最終真實節電量：</strong><span style="color:#166534;font-weight:800;">' + fmt(trueSavings, 0) + ' kWh</span>（若未做 NRA 會誤算為 ' + fmt(naiveSavings, 0) + ' kWh）</div>'
      ].join('');
      return;
    }

    if (type === 't6-chiller') {
      var designDt = numVal(calcEl, 'designDt');
      var actualDt = numVal(calcEl, 'actualDt');
      var sensorErr = numVal(calcEl, 'sensorErr');
      var chillerKw = numVal(calcEl, 'chillerKw');
      var rtLoad = numVal(calcEl, 'rtLoad');
      if ([designDt, actualDt, sensorErr, chillerKw, rtLoad].some(function (v) { return !Number.isFinite(v); })) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 請輸入有效數字。</span>';
        return;
      }
      if (designDt <= 0 || actualDt <= 0 || sensorErr < 0 || chillerKw <= 0 || rtLoad <= 0) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 溫差、主機功率與冷凍噸須大於 0，溫度計誤差不可為負。</span>';
        return;
      }
      var dtLbl = calcEl.querySelector('[data-sg-lbl="actualDt"]');
      if (dtLbl) dtLbl.textContent = fmt(actualDt, 1) + ' °C';

      var dtAbsErr = Math.sqrt(sensorErr * sensorErr + sensorErr * sensorErr);
      var designRelErr = (dtAbsErr / designDt) * 100;
      var actualRelErr = (dtAbsErr / actualDt) * 100;
      var kwPerRt = chillerKw / rtLoad;
      var cop = 3.517 / kwPerRt;

      // 動態 SVG 儀表：溫差 1.0°C ~ 6.5°C（1.5°C 紅區 vs 5.0°C 綠區）
      var dtMin = 1.0;
      var dtMax = 6.5;
      var mapDtX = function (dt) {
        var clamped = Math.max(dtMin, Math.min(dtMax, dt));
        return 30 + ((clamped - dtMin) / (dtMax - dtMin)) * 400;
      };
      var redEndX = mapDtX(2.5);
      var amberEndX = mapDtX(4.0);
      var curX = mapDtX(actualDt);
      var desX = mapDtX(designDt);
      var zoneColor = actualDt < 2.5 ? '#DC2626' : (actualDt < 4.0 ? '#D97706' : '#16A34A');
      var zoneText = actualDt < 2.5 ? '危險紅區（低溫差誤差放大！）' : (actualDt < 4.0 ? '警戒黃區' : '安全綠區（設計滿載）');

      // 誤差反比曲線 (1.0°C ~ 6.5°C)
      var errCurvePts = [];
      for (var dtStep = 1.0; dtStep <= 6.51; dtStep += 0.25) {
        var rel = Math.min(35, (dtAbsErr / dtStep) * 100);
        var cy = 114 - (rel / 35) * 86;
        errCurvePts.push(mapDtX(dtStep).toFixed(1) + ',' + cy.toFixed(1));
      }
      var curErrClamped = Math.min(35, actualRelErr);
      var curErrY = 114 - (curErrClamped / 35) * 86;

      out.innerHTML = [
        '<div class="sg-svg-box">',
        '  <svg viewBox="0 0 460 156" role="img" aria-label="冰水低溫差 RSS 誤差放大動態 SVG 儀表">',
        '    <rect x="30" y="18" width="' + (redEndX - 30).toFixed(1) + '" height="96" fill="rgba(220, 38, 38, 0.10)"></rect>',
        '    <rect x="' + redEndX.toFixed(1) + '" y="18" width="' + (amberEndX - redEndX).toFixed(1) + '" height="96" fill="rgba(217, 119, 6, 0.09)"></rect>',
        '    <rect x="' + amberEndX.toFixed(1) + '" y="18" width="' + (430 - amberEndX).toFixed(1) + '" height="96" fill="rgba(22, 163, 74, 0.10)"></rect>',
        '    <text x="' + ((30 + redEndX) / 2).toFixed(1) + '" y="32" font-size="10" font-weight="800" fill="#B91C1C" text-anchor="middle">1.5°C 紅區</text>',
        '    <text x="' + ((amberEndX + 430) / 2).toFixed(1) + '" y="32" font-size="10" font-weight="800" fill="#166534" text-anchor="middle">5.0°C 綠區</text>',
        '    <line x1="30" y1="114" x2="430" y2="114" stroke="#94A3B8" stroke-width="1.2"></line>',
        '    <polyline fill="none" stroke="#1E3A8A" stroke-width="2.5" points="' + errCurvePts.join(' ') + '"></polyline>',
        '    <line x1="' + desX.toFixed(1) + '" y1="18" x2="' + desX.toFixed(1) + '" y2="114" stroke="#16A34A" stroke-width="1.6" stroke-dasharray="4,3"></line>',
        '    <text x="' + desX.toFixed(1) + '" y="128" font-size="9.5" font-weight="700" fill="#166534" text-anchor="middle">設計 ' + fmt(designDt, 1) + '°C (' + fmt(designRelErr, 1) + '%)</text>',
        '    <line x1="' + curX.toFixed(1) + '" y1="18" x2="' + curX.toFixed(1) + '" y2="114" stroke="' + zoneColor + '" stroke-width="2"></line>',
        '    <circle cx="' + curX.toFixed(1) + '" cy="' + curErrY.toFixed(1) + '" r="6" fill="' + zoneColor + '" stroke="#FFFFFF" stroke-width="2"></circle>',
        '    <text x="230" y="147" font-size="11" font-weight="800" fill="' + zoneColor + '" text-anchor="middle">目前實測溫差 ' + fmt(actualDt, 1) + '°C ➔ 誤差 ' + fmt(actualRelErr, 1) + '%（' + zoneText + '）</text>',
        '  </svg>',
        '</div>',
        '<div><strong>【冰水低溫差 RSS 放大效應】</strong>兩支溫度計合成誤差 ±' + fmt(dtAbsErr, 3) + ' °C；設計溫差（' + fmt(designDt, 1) + '°C）相對誤差 ' + fmt(designRelErr, 1) + '%，實測溫差（' + fmt(actualDt, 1) + '°C）誤差為 <span style="color:' + zoneColor + ';font-weight:800;">' + fmt(actualRelErr, 1) + '%</span>！</div>',
        '<div><strong>【冷凍噸效率換算】</strong>每冷凍噸耗電 <strong>' + fmt(kwPerRt, 3) + ' kW/RT</strong>，換算性能係數 <strong>COP ＝ ' + fmt(cop, 2) + '</strong>（計算式：3.517 除以 kW/RT）。</div>'
      ].join('');
      return;
    }

    if (type === 't6-pump-air-pf') {
      var baseKw = numVal(calcEl, 'baseKw');
      var speedPct = numVal(calcEl, 'speedPct');
      var compKw = numVal(calcEl, 'compKw');
      var cmm = numVal(calcEl, 'cmm');
      var realKw = numVal(calcEl, 'realKw');
      var kvar = numVal(calcEl, 'kvar');
      if ([baseKw, speedPct, compKw, cmm, realKw, kvar].some(function (v) { return !Number.isFinite(v); })) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 請輸入有效數字。</span>';
        return;
      }
      if (baseKw < 0 || speedPct <= 0 || speedPct > 120 || compKw < 0 || cmm <= 0 || realKw <= 0 || kvar < 0) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 轉速需介於 1% 至 120%，風量與實功須大於 0。</span>';
        return;
      }
      var spdLbl = calcEl.querySelector('[data-sg-lbl="speedPct"]');
      if (spdLbl) spdLbl.textContent = fmt(speedPct, 0) + ' %';

      var ratio = speedPct / 100;
      var newKw = baseKw * ratio * ratio * ratio;
      var pumpSavePct = (1 - ratio * ratio * ratio) * 100;
      var spPower = compKw / cmm;
      var kva = Math.sqrt(realKw * realKw + kvar * kvar);
      var pf = realKw / kva;

      // 泵浦變頻轉速三次方動態 SVG 曲線（50%~100%）
      var mapSpdX = function (s) { return 48 + ((Math.max(50, Math.min(100, s)) - 50) / 50) * 370; };
      var mapPwrY = function (pPct) { return 134 - (Math.max(0, Math.min(110, pPct)) / 110) * 108; };
      var cubicPts = [];
      var linearPts = [];
      for (var sp = 50; sp <= 100; sp += 2.5) {
        var rSp = sp / 100;
        cubicPts.push(mapSpdX(sp).toFixed(1) + ',' + mapPwrY(rSp * rSp * rSp * 100).toFixed(1));
        linearPts.push(mapSpdX(sp).toFixed(1) + ',' + mapPwrY(sp).toFixed(1));
      }
      var ref80X = mapSpdX(80);
      var ref80Y = mapPwrY(51.2);
      var curSpdX = mapSpdX(speedPct);
      var curPwrPct = ratio * ratio * ratio * 100;
      var curSpdY = mapPwrY(curPwrPct);

      out.innerHTML = [
        '<div class="sg-svg-box">',
        '  <svg viewBox="0 0 460 166" role="img" aria-label="泵浦變頻轉速三次方動態 SVG 曲線">',
        '    <line x1="48" y1="22" x2="48" y2="134" stroke="#CBD5E1" stroke-width="1.2"></line>',
        '    <line x1="48" y1="134" x2="424" y2="134" stroke="#CBD5E1" stroke-width="1.2"></line>',
        '    <polyline fill="none" stroke="#94A3B8" stroke-width="1.8" stroke-dasharray="4,4" points="' + linearPts.join(' ') + '"></polyline>',
        '    <polyline fill="none" stroke="#2563EB" stroke-width="3" points="' + cubicPts.join(' ') + '"></polyline>',
        '    <circle cx="' + ref80X.toFixed(1) + '" cy="' + ref80Y.toFixed(1) + '" r="4.5" fill="#F59E0B" stroke="#FFFFFF" stroke-width="1.5"></circle>',
        '    <text x="' + (ref80X - 4).toFixed(1) + '" y="' + (ref80Y + 15).toFixed(1) + '" font-size="9.5" font-weight="800" fill="#B45309" text-anchor="middle">80% 轉速＝省電 48.8%</text>',
        '    <line x1="' + curSpdX.toFixed(1) + '" y1="26" x2="' + curSpdX.toFixed(1) + '" y2="134" stroke="#16A34A" stroke-width="1.5" stroke-dasharray="3,2"></line>',
        '    <circle cx="' + curSpdX.toFixed(1) + '" cy="' + curSpdY.toFixed(1) + '" r="6" fill="#16A34A" stroke="#FFFFFF" stroke-width="2"></circle>',
        '    <text x="52" y="16" font-size="10" font-weight="700" fill="#2563EB">藍色實線：軸功率三次方曲線 ｜ 灰虛線：流量一次方</text>',
        '    <text x="48" y="152" font-size="10" font-weight="700" fill="#64748B">50% 轉速</text>',
        '    <text x="233" y="152" font-size="10.5" font-weight="800" fill="#166534" text-anchor="middle">目前 ' + fmt(speedPct, 0) + '% 轉速 ➔ 功率剩 ' + fmt(curPwrPct, 1) + '%（省 ' + fmt(pumpSavePct, 1) + '%）</text>',
        '    <text x="418" y="152" font-size="10" font-weight="700" fill="#64748B" text-anchor="end">100%</text>',
        '  </svg>',
        '</div>',
        '<div><strong>【泵浦相似定律三次方】</strong>轉速 ' + fmt(speedPct, 0) + '% 時，功率降至 <span style="color:#166534;font-weight:800;">' + fmt(newKw, 2) + ' kW</span>（理論節電率 ' + fmt(pumpSavePct, 1) + '%）。</div>',
        '<div><strong>【空壓比功率】</strong>' + fmt(spPower, 2) + ' kW/CMM（數值越低越省電，優質目標約 5.5 至 6.5 kW/CMM）。</div>',
        '<div><strong>【生啤酒功率因數】</strong>視在功率 ' + fmt(kva, 1) + ' kVA，功率因數 PF ＝ <span style="color:#1E3A8A;font-weight:800;">' + fmt(pf, 3) + '</span>（低於 0.80 需加裝電容器罰款預警！）。</div>'
      ].join('');
      return;
    }

    if (type === 't6-roi') {
      var capex = numVal(calcEl, 'capex');
      var annualRev = numVal(calcEl, 'annualRev');
      var omCost = numVal(calcEl, 'omCost');
      var ratePct = numVal(calcEl, 'ratePct');
      var years = numVal(calcEl, 'years');
      if ([capex, annualRev, omCost, ratePct, years].some(function (v) { return !Number.isFinite(v); })) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 請輸入有效數字。</span>';
        return;
      }
      if (capex <= 0 || annualRev <= 0 || omCost < 0 || ratePct < 0 || years < 1 || years > 30) {
        out.innerHTML = '<span class="sg-calc-warn">⚠️ 投資金額與年收益須大於 0，年限介於 1 至 30 年。</span>';
        return;
      }
      var netAnnual = annualRev - omCost;
      var payback = netAnnual > 0 ? capex / netAnnual : Infinity;
      var r = ratePct / 100;
      var npv = -capex;
      for (var y = 1; y <= Math.floor(years); y++) {
        npv += netAnnual / Math.pow(1 + r, y);
      }
      out.innerHTML = [
        '<div><strong>每年淨節能現金流：</strong>' + fmt(netAnnual, 0) + ' 萬元（年省電費減維護費）</div>',
        '<div><strong>簡單投資回收年限（ROI Payback）：</strong><span style="color:#1E3A8A;font-weight:800;">' + (Number.isFinite(payback) ? fmt(payback, 2) + ' 年' : '無法回收') + '</span></div>',
        '<div><strong>' + Math.floor(years) + ' 年期淨現值（NPV，折現率 ' + fmt(ratePct, 1) + '%）：</strong><span style="color:' + (npv >= 0 ? '#166534' : '#B91C1C') + ';font-weight:800;">' + fmt(npv, 1) + ' 萬元</span>（大於 0 代表值得投資）</div>'
      ].join('');
    }
  }

  var IPMVP_STUDY_GUIDES = {
    T1: {
      id: 'T1',
      title: 'T1｜IPMVP 與 M&V 基礎架構',
      subtitle: '高中生白話搞懂反事實基準線、ESPC、互動效應，以及台灣《能源管理法》與 ESCO 補助最新規範',
      accordions: [
        {
          id: 'T1-A1',
          badge: '費曼學習法',
          title: '核心深度拆解：ESPC 合約、反事實節能量、量測邊界與互動效應',
          defaultOpen: true,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-nb-bar">',
            '    <span class="sg-badge">T1 核心知識卡</span>',
            '    <button type="button" class="sg-nb-btn" data-sg-notebook="T1">📓 串接 Gemini Notebook 深度追問</button>',
            '  </div>',
            '  <div class="sg-box sg-box-blue">',
            '    <div class="sg-box-title">💡 高中生生活比喻：量不到「平行宇宙」的電費，怎麼證明省電？</div>',
            '    <p>電表只會告訴你「換完變頻冷氣後用了多少度電」，但它永遠不會告訴你「如果沒換冷氣，在同樣爆熱的今年夏天原本會花多少電」。<strong>節能量就是一個「不存在的平行宇宙」減去「現實世界」</strong>！IPMVP 用數學把那個「沒改設備的平行宇宙（<strong>調整後基準線</strong>）」算出來，再減去報告期實測用電，才能在 ESCO 節能績效保證合約（ESPC）裡公平分潤。</p>',
            '  </div>',
            '  <div class="sg-formula">反事實節能量公式：節能量等於基準線能耗減去報告期能耗，再依情況加上或減去調整量（例行調整加上非例行調整）</div>',
            '  <div class="sg-grid-2">',
            '    <div class="sg-card">',
            '      <h4>📜 ESPC 節能績效保證合約兩大模式</h4>',
            '      <p><strong>保證節能型（Guaranteed Savings）：</strong>業主出錢或貸款，ESCO 保證至少省下約定度數，不夠就由 ESCO 賠差額。<br><strong>效益分享型（又稱節能分享型，Shared Savings）：</strong>ESCO 出資買設備，雙方依 M&V 算出的節電收益按比例分帳（例如七三分）。</p>',
            '    </div>',
            '    <div class="sg-card">',
            '      <h4>🔲 量測邊界與互動效應（Interactive Effects）</h4>',
            '      <p><strong>量測邊界：</strong>畫出「你要算帳的範圍」（單台設備 vs 全廠總表）。<br><strong>互動效應：</strong>換裝高效率 LED 燈管後，燈具發熱變少，<strong>順便讓室內空調冷房負載下降（額外省冷氣電）</strong>；但冬天開暖氣時熱量變少反而會微幅增加暖氣耗能。邊界若只畫在燈具，互動效應就必須另外估算！</p>',
            '    </div>',
            '  </div>',
            '  <div class="sg-box">',
            '    <div class="sg-box-title">🏢 ESCO 產業定義與三大核心業務</div>',
            '    <p><strong>ESCO（能源技術服務業，Energy Service Company）：</strong>以專業節能診斷、工程改善與績效量測驗證（M&V）為核心，協助用戶在不影響產能與舒適度下降低能耗，並以省下的電費支應改善投資。</p>',
            '    <ul>',
            '      <li><strong>1. 績效保證合約（ESPC）：</strong>簽訂保證節能或效益分享合約，依 M&V 驗證結果承擔風險與分潤。</li>',
            '      <li><strong>2. 節能改善工程（Retrofit）：</strong>執行冰水主機、空壓機、變頻泵浦、LED 照明與 EMS 能源管理系統等汰換與系統優化施工。</li>',
            '      <li><strong>3. 節能顧問諮詢（Consulting &amp; Audit）：</strong>提供能源查核、專業節能診斷、ISO 50001 導入與碳盤查減碳規劃。</li>',
            '    </ul>',
            '  </div>',
            '  <div class="sg-table-wrap">',
            '    <table class="sg-table">',
            '      <thead><tr><th>比較維度</th><th>節能診斷工程師（改善前）</th><th>節能績效量測與驗證工程師（改善後）</th></tr></thead>',
            '      <tbody>',
            '        <tr><td><strong>核心任務</strong></td><td><strong>找熱點與評估 ROI：</strong>盤點重大能源使用（SEU）、量測公用設備效率、估算節電潛力與投資回收年限（ROI／NPV）。</td><td><strong>排除干擾與簽證節能量：</strong>建立基準線迴歸模型、區分例行／非例行調整（NRA）、計算不確定度並簽證 M&V 報告。</td></tr>',
            '        <tr><td><strong>關鍵工具</strong></td><td>勾表、紅外線熱像儀、超音波測漏儀、照度計與初步能耗盤點表。</td><td>智慧電表與 EMS 連續紀錄、ASHRAE 14 統計檢定（R²、CV(RMSE)、NMBE）、90/10 抽樣與 CUSUM。</td></tr>',
            '        <tr><td><strong>複合戰力轉化<br>（環檢與職安 ➔ M&V）</strong></td><td colspan="2"><strong>① 環境檢測（空、水、廢、毒採樣品保 QA/QC）➔ M&V 儀器校準：</strong>將「採樣代表性、空白／重複樣品品管、儀器校正追溯、嚴禁事後刪改數據」精神，轉化為電表 CT/PT 查核與感測器定期校準能力。<br><strong>② 職安衛經驗 ➔ 品質把關與範疇二減碳認證：</strong>運用作業面照度（Lux）、通風與溫濕度（IEQ）稽核經驗確保節能不犧牲工安，並串接電力排碳係數與 T-REC 憑證，完成<strong>範疇二（Scope 2）減碳認證</strong>。</td></tr>',
            '      </tbody>',
            '    </table>',
            '  </div>',
            '  <div class="sg-box">',
            '    <div class="sg-box-title">🧭 IPMVP 六大核心原則（口訣：準完保關透）</div>',
            '    <p><strong>準確性（Accurate）</strong>、<strong>完整性（Complete）</strong>、<strong>保守性（Conservative，寧可少算也不要膨風）</strong>、<strong>一致性（Consistent）</strong>、<strong>相關性（Relevant）</strong>、<strong>透明度（Transparent）</strong>。</p>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T1-A2',
          badge: '台灣法規與政策',
          title: '台灣法規延伸與政策框架：能源管理法 800 kW、115 年 5 月診斷新制與 ESCO 補助',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-green">',
            '    <div class="sg-box-title">🇹🇼 我國工業節能政策發展歷程與核心</div>',
            '    <p>從早期《能源管理法》強制大用戶申報、推動工業區節能輔導與 ISO 50001，進化到「2050 淨零轉型深度節能計畫」：透過<strong>能源管理人員制度、強制節能診斷計畫、以及 ESCO 節能績效保證專案補助</strong>，引導工廠用科學化 M&V 落實持續減碳。</p>',
            '  </div>',
            '  <div class="sg-box sg-box-amber">',
            '    <div class="sg-box-title">⚖️ 《能源管理法》大用戶（契約容量超過 800 kW）強制規範</div>',
            '    <ul>',
            '      <li><strong>能源查核申報與能管員：</strong>契約容量超過 800 kW 須設置合格「能源管理人員」，並於每年 1 月 31 日前向經濟部能源署申報前一年能源使用資料、能效指標管理與執行節能情形。</li>',
            '      <li><strong>能源使用說明書（能說書）審查：</strong>新設或擴建達一定規模之能源使用設施，須檢附「能說書」說明製程與公用設備效率，審查通過才准設立或擴建。</li>',
            '      <li><strong>114–117 年節電目標升級：</strong>法規目標由過去年均 1%，配合深度節能強化為 <strong>114 至 117 年年平均節電率 1.0% 至 1.5% 目標</strong>。</li>',
            '      <li><strong>115 年 5 月《能源用戶辦理節能診斷及訂定節能計畫規定》：</strong>規定指定大用戶必須<strong>每 10 年至少辦理 1 次專業節能診斷</strong>，並據以<strong>訂定 5 年期節能計畫</strong>追蹤執行！</li>',
            '    </ul>',
            '  </div>',
            '  <div class="sg-table-wrap">',
            '    <table class="sg-table">',
            '      <thead><tr><th>項目</th><th>《節能績效保證專案示範推廣補助要點》（ESCO 補助）核心規定</th></tr></thead>',
            '      <tbody>',
            '        <tr><td><strong>申請門檻</strong></td><td>單一專案節電量或系統容量須達 <strong>100 kW 以上</strong>（整合型專案須達 <strong>500 kW 以上</strong>），且預期<strong>節能率須達 10% 以上</strong>。</td></tr>',
            '        <tr><td><strong>補助比例與計算範例<br>（最高 40%）</strong></td><td><strong>中小企業基本補助 30% 加上優先項目加碼 10%，等於最高補助 40%！</strong><br><strong>白話試算：</strong>某中小企業投入 <strong>500 萬元</strong> 更新冰水主機變頻與 EMS（符合優先項目），基本補助 500 萬乘以 30% 等於 150 萬元，加碼補助 500 萬乘以 10% 等於 50 萬元，<strong>合計可獲補助 200 萬元（40%）</strong>，企業僅需自籌 300 萬元。</td></tr>',
            '        <tr><td><strong>簽證與審查</strong></td><td>M&V 計畫與報告須由合格<strong>量測驗證工程師簽證</strong>；量測與驗證方法在評選審查佔比達 <strong>20%</strong>，優先導入重大能源使用（SEU）效率管理。</td></tr>',
            '        <tr><td><strong>報告繳交時限</strong></td><td>基準線報告須於簽約／核定後 <strong>30 日內</strong>提交；專案完工報告須於完工後 <strong>45 日內</strong>提交。</td></tr>',
            '        <tr><td><strong>ISO 50001 實務對照</strong></td><td><strong>電力工業集團：</strong>多廠區集團化導入 ISO 50001，建立跨廠 EnPI 標竿與標準化電表架構。<br><strong>電動自行車新星企業：</strong>處於高速擴產期，透過 ISO 50001 建立「產量連動」動態基準線（EnB），避免產量暴增被誤判為耗能惡化。</td></tr>',
            '      </tbody>',
            '    </table>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T1-A3',
          badge: '互動工具與計算',
          title: '平行宇宙基準線與規避能源動態圖（滑桿即時模擬與 0.466 減碳）',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-stepper" data-sg-stepper="T1">',
            '    <div class="sg-step-tabs">',
            '      <button type="button" class="sg-step-btn is-active" data-sg-step-btn="1">Step 1：建立平行宇宙基準線</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="2">Step 2：扣掉報告期實測用電</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="3">Step 3：乘以 0.466 算減碳</button>',
            '    </div>',
            '    <div class="sg-step-panel is-open" data-sg-step-panel="1">',
            '      <p><strong>情境：</strong>某廠去年基準用電 100,000 度。今年夏天更熱且產量提高，依迴歸模型推算「沒改設備原本會多用 18,000 度」（例行調整），加上新設伺服器（非例行調整增加 5,000 度）。</p>',
            '      <p><strong>Step 1 算式：</strong>調整後基準線等於 100,000 加上 18,000 再加上 5,000，等於 <strong>123,000 kWh</strong>。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="2">下一步：進入 Step 2 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="2">',
            '      <p><strong>Step 2 算式：</strong>今年實際電表抄表為 93,000 kWh。規避能源使用（真實節電量）等於 123,000 減去 93,000，等於 <strong>30,000 kWh</strong>（節電率 24.4%）。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="3">下一步：進入 Step 3 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="3">',
            '      <p><strong>Step 3 算式：</strong>採用電力排碳係數 0.466 公斤／度，減碳量等於 30,000 乘以 0.466 再除以 1,000，等於 <strong>13.98 公噸二氧化碳當量</strong>。</p>',
            '    </div>',
            '  </div>',
            '  <div class="sg-calc" data-sg-calc="t1-dynamic">',
            '    <div class="sg-calc-title">📊 極簡互動工具：平行宇宙基準線與規避能源動態圖（拖動滑桿即時看變化）</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>報告期平均氣溫：<span data-sg-lbl="temp">29 °C</span></label><input type="range" data-sg-in="temp" min="20" max="36" step="1" value="29"></div>',
            '      <div class="sg-field"><label>報告期產量水準：<span data-sg-lbl="prod">115 %</span></label><input type="range" data-sg-in="prod" min="70" max="140" step="5" value="115"></div>',
            '      <div class="sg-field"><label>改善後實測用電：<span data-sg-lbl="repUse">90000 kWh</span></label><input type="range" data-sg-in="repUse" min="60000" max="120000" step="1000" value="90000"></div>',
            '      <div class="sg-field"><label>非例行調整 NRA (kWh)</label><input type="number" data-sg-in="nra" value="5000" step="500"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '    <div class="sg-nb-bar"><button type="button" class="sg-nb-btn" data-sg-notebook="T1">📓 串接 Gemini Notebook 深度追問</button></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T1-A4',
          badge: '觀念演練',
          title: '觀念情境互動演練（點擊選項即時批改）',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-drill-card" data-sg-question="T1-Q1">',
            '    <div class="sg-drill-q">情境 1：某商辦將傳統日光燈全數換成發熱量更低的 LED 燈管後，發現樓層空調用電也跟著下降。在 IPMVP 中這稱為什麼現象？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T1-Q1" data-sg-correct="false">A. 非例行調整（NRA）</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T1-Q1" data-sg-correct="true">B. 互動效應（Interactive Effects），因照明散熱減少而降低空調冷房負載</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T1-Q1" data-sg-correct="false">C. 基準線靜態因子漂移</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T1-Q1" data-sg-msg="白話解析：省了燈的電同時減少室內發熱，讓冷氣不用吹那麼辛苦，這就是典型的「跨系統互動效應」。"></div>',
            '  </div>',
            '  <div class="sg-drill-card" data-sg-question="T1-Q2">',
            '    <div class="sg-drill-q">情境 2：依我國 115 年 5 月《能源用戶辦理節能診斷及訂定節能計畫規定》與《能源管理法》，契約容量超過 800 kW 的大用戶必須遵守哪項週期規定？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T1-Q2" data-sg-correct="false">A. 每年辦理 1 次節能診斷、訂定 1 年計畫</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T1-Q2" data-sg-correct="true">B. 每 10 年至少辦理 1 次節能診斷，並訂定 5 年期節能計畫（搭配 114–117 年年節電率 1.0%–1.5% 目標）</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T1-Q2" data-sg-correct="false">C. 只需在申請 ESCO 補助時才須申報，平時免設能管員</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T1-Q2" data-sg-msg="考點必背：每 10 年診斷、提 5 年計畫！且 ESCO 補助要求單一 100 kW（整合 500 kW）、節能率 10% 以上、基準線 30 日／完工 45 日內繳報告。"></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        }
      ]
    },

    T2: {
      id: 'T2',
      title: 'T2｜四大量測驗證選項（Options A, B, C, D）詳解',
      subtitle: '掌握 Option A 關鍵參數約定、Option B 全參數實測、Option C 10% 門檻與 Option D 校準模擬',
      accordions: [
        {
          id: 'T2-A1',
          badge: '費曼學習法',
          title: '核心深度拆解：Options A, B, C, D 四種量法怎麼選才不花冤枉錢？',
          defaultOpen: true,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-nb-bar">',
            '    <span class="sg-badge">T2 核心知識卡</span>',
            '    <button type="button" class="sg-nb-btn" data-sg-notebook="T2">📓 串接 Gemini Notebook 深度追問</button>',
            '  </div>',
            '  <div class="sg-box sg-box-blue">',
            '    <div class="sg-box-title">💡 高中生生活比喻：想知道新球鞋幫你跑多快，要看什麼表？</div>',
            '    <p><strong>Option A（關鍵參數與約定值）：</strong>只測鞋重，每天跑幾分鐘用雙方講好的固定時數估算，最省錢（如換 LED 燈）。<br><strong>Option B（全參數實測）：</strong>綁上運動手環全程記錄速度與心跳，每一秒都不放過（如冰機／泵浦加變頻器）。<br><strong>Option C（全廠總表搭配迴歸）：</strong>直接看全校體適能總成績單，但你的進步幅度必須夠大（<strong>節電率大於或等於 10%</strong>），才不會被天氣變化淹沒。<br><strong>Option D（電腦校準模擬）：</strong>新學校剛蓋好沒去年成績，只好用模擬器跑出虛擬基準線（eQUEST / EnergyPlus）。</p>',
            '  </div>',
            '  <div class="sg-table-wrap">',
            '    <table class="sg-table">',
            '      <thead><tr><th>選項</th><th>量測邊界與方式</th><th>關鍵規範與適用場景</th></tr></thead>',
            '      <tbody>',
            '        <tr><td><strong>Option A</strong></td><td>改裝隔離：關鍵參數實測與其餘採<strong>約定值（Stipulated Values）</strong></td><td>適合參數極穩定的改善，例如<strong>照明汰換</strong>（抽樣測燈具瓦數，點燈時數採約定或短期紀錄）。</td></tr>',
            '        <tr><td><strong>Option B</strong></td><td>改裝隔離：<strong>全參數連續或定期實測</strong></td><td>適合負載與時間隨生產或氣候變動的設備，例如<strong>變頻器（VFD）、冰水主機、空壓機</strong>。</td></tr>',
            '        <tr><td><strong>Option C</strong></td><td><strong>全廠／全棟總電表</strong>搭配多元迴歸模型</td><td>多項節能措施同時進行時適用；總表<strong>節電率通常須大於或等於 10%</strong>，否則節電訊號會被雜訊淹沒。</td></tr>',
            '        <tr><td><strong>Option D</strong></td><td><strong>校準模擬</strong>（eQUEST / EnergyPlus 等軟體）</td><td>適用於<strong>新建建築或缺乏歷史基準線</strong>的深度改造專案，需用實測電費單校準模擬模型。</td></tr>',
            '      </tbody>',
            '    </table>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T2-A2',
          badge: '互動決策與負載模擬',
          title: '極簡互動工具：選項決策驗證卡 ＋ 五大公用系統動態負載 SVG',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-calc" data-sg-calc="t2-decision">',
            '    <div class="sg-calc-title">🧭 互動式 Option A / B / C / D 決策情境驗證卡</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>1. 量測邊界範圍</label><select data-sg-in="scope"><option value="iso">單一系統／設備隔離（如照明、冰機）</option><option value="whole">全廠／全棟台電總電表</option></select></div>',
            '      <div class="sg-field"><label>2. 是否有完整歷史基準期資料？</label><select data-sg-in="baseline"><option value="yes">有（可取得改善前 12 個月電表/資料）</option><option value="no">無（新建廠房或資料完全毀損）</option></select></div>',
            '      <div class="sg-field"><label>3. 預期全廠總節電率</label><select data-sg-in="pct"><option value="high">大於或等於 10%（訊號明確）</option><option value="low">小於 10%（例如僅 4%）</option></select></div>',
            '      <div class="sg-field"><label>4. 未量測參數（如運轉時數）穩定度</label><select data-sg-in="param"><option value="stable">極穩定（可雙方書面約定）</option><option value="dynamic">隨產量/天氣劇烈變動（不可約定）</option></select></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '  </div>',
            '  <div class="sg-calc" data-sg-calc="t2-util-load">',
            '    <div class="sg-calc-title">📊 五大公用系統動態負載分配 SVG（拖曳滑桿即時辨識 SEU 熱點與對應 Option）</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>空調冰水主機：<span data-sg-lbl="hvacKw">420 kW</span></label><input type="range" data-sg-in="hvacKw" min="0" max="800" step="10" value="420"></div>',
            '      <div class="sg-field"><label>空壓機系統：<span data-sg-lbl="airKw">220 kW</span></label><input type="range" data-sg-in="airKw" min="0" max="500" step="10" value="220"></div>',
            '      <div class="sg-field"><label>泵浦與風機：<span data-sg-lbl="pumpKw">140 kW</span></label><input type="range" data-sg-in="pumpKw" min="0" max="400" step="10" value="140"></div>',
            '      <div class="sg-field"><label>照明系統：<span data-sg-lbl="lightKw">80 kW</span></label><input type="range" data-sg-in="lightKw" min="0" max="300" step="10" value="80"></div>',
            '      <div class="sg-field"><label>製程／其他：<span data-sg-lbl="otherKw">140 kW</span></label><input type="range" data-sg-in="otherKw" min="0" max="500" step="10" value="140"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '    <div class="sg-nb-bar"><button type="button" class="sg-nb-btn" data-sg-notebook="T2">📓 串接 Gemini Notebook 深度追問</button></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T2-A3',
          badge: '抽樣與計算器',
          title: 'Option A 抽樣 FPC 與互動效應 Step 1 ➔ Step 2 ➔ Step 3 實算與計算器',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-stepper" data-sg-stepper="T2">',
            '    <div class="sg-step-tabs">',
            '      <button type="button" class="sg-step-btn is-active" data-sg-step-btn="1">Step 1：算無限母體基準 n0</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="2">Step 2：有限母體修正 FPC</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="3">Step 3：加上空調互動效應</button>',
            '    </div>',
            '    <div class="sg-step-panel is-open" data-sg-step-panel="1">',
            '      <p><strong>情境：</strong>工廠換裝 300 盞 LED 燈具，採用 Option A 抽樣實測瓦數（90% 信賴水準 Z 值等於 1.645、誤差容許 e 等於 10%、變異係數 CV 等於 0.5）。</p>',
            '      <p><strong>Step 1 算式：</strong>n0 等於（1.645 乘以 0.5 除以 0.10）的平方，也就是 8.225 的平方，等於 <strong>67.65（取整數 68 盞）</strong>。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="2">下一步：進入 Step 2 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="2">',
            '      <p><strong>Step 2 算式：</strong>因為總燈數只有 N 等於 300 盞，套用有限母體修正（FPC）：n 等於（300 乘以 67.65）除以（300 加上 67.65 減去 1），等於 <strong>56 盞</strong>！省下 12 盞量測工時。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="3">下一步：進入 Step 3 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="3">',
            '      <p><strong>Step 3 算式：</strong>若 300 盞燈共省下 12 kW 發熱功率，空調主機 COP 等於 4.0，則空調額外省下 12 除以 4.0 等於 <strong>3.0 kW</strong> 的互動效應節電量！</p>',
            '    </div>',
            '  </div>',
            '  <div class="sg-calc" data-sg-calc="t2-fpc">',
            '    <div class="sg-calc-title">🧮 Option A 抽樣數（FPC）與空調互動效應小計算器</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>母體總設備數 N (盞/台)</label><input type="number" data-sg-in="popN" value="300" min="1"></div>',
            '      <div class="sg-field"><label>Z 值 (90%信心水準為 1.645)</label><input type="number" data-sg-in="zVal" value="1.645" step="0.005" min="0.1"></div>',
            '      <div class="sg-field"><label>變異係數 CV</label><input type="number" data-sg-in="cv" value="0.5" step="0.05" min="0.05"></div>',
            '      <div class="sg-field"><label>容許誤差 e</label><input type="number" data-sg-in="err" value="0.1" step="0.01" min="0.01"></div>',
            '      <div class="sg-field"><label>照明減熱功率 (kW)</label><input type="number" data-sg-in="lampW" value="12" step="1" min="0"></div>',
            '      <div class="sg-field"><label>室內空調 COP</label><input type="number" data-sg-in="chillerCop" value="4.0" step="0.1" min="0.5"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T2-A4',
          badge: '觀念演練',
          title: '觀念情境互動演練（點擊選項即時批改）',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-drill-card" data-sg-question="T2-Q1">',
            '    <div class="sg-drill-q">情境 1：某大賣場只更換了生鮮區冷藏櫃照明燈管，預期僅佔全棟總電費的 3.5%。業主想直接用台電總電表（Option C）來驗證省電量，專家為何反對？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T2-Q1" data-sg-correct="false">A. 因為 Option C 不能用於商業建築</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T2-Q1" data-sg-correct="true">B. 節電率遠低於 10% 門檻，總電表會被天氣與人潮雜訊淹沒，應改用 Option A</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T2-Q1" data-sg-correct="false">C. 因為照明改善一定要用 eQUEST 模擬</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T2-Q1" data-sg-msg="Option C 鐵則：全廠總表節電率通常必須大於或等於 10% 才看得出來！僅佔 3.5% 的照明專案改採 Option A 最精準省錢。"></div>',
            '  </div>',
            '  <div class="sg-drill-card" data-sg-question="T2-Q2">',
            '    <div class="sg-drill-q">情境 2：科技廠新建一座無塵室大樓，還沒有過去一年的用電歷史數據，但業主想證明「高效設計比法規基準省電 22%」。請問應採用哪個選項？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T2-Q2" data-sg-correct="false">A. Option A（約定照明瓦數）</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T2-Q2" data-sg-correct="false">B. Option C（全廠總表迴歸）</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T2-Q2" data-sg-correct="true">C. Option D（校準電腦模擬，如 eQUEST / EnergyPlus）</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T2-Q2" data-sg-msg="新建建築或無歷史基準期資料時，唯一能建立反事實基準線的方法就是 Option D 校準模擬！"></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        }
      ]
    },

    T3: {
      id: 'T3',
      title: 'T3｜M&V 計畫書（M&V Plan）擬定實務',
      subtitle: '基準期、獨立變數 vs 靜態因子、預算 10% 紅線、品保校正（精確 vs 準確）、EMS 與 ISO 三大標準對照',
      accordions: [
        {
          id: 'T3-A1',
          badge: '計畫書核心',
          title: '基準期長度、獨立變數 vs 靜態因子，與 M&V 預算編列原則（小於 10%）',
          defaultOpen: true,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-nb-bar">',
            '    <span class="sg-badge">T3 核心知識卡</span>',
            '    <button type="button" class="sg-nb-btn" data-sg-notebook="T3">📓 串接 Gemini Notebook 深度追問</button>',
            '  </div>',
            '  <div class="sg-box sg-box-blue">',
            '    <div class="sg-box-title">💡 高中生白話：簽約前要先寫好「遊戲規則說明書（M&V Plan）」</div>',
            '    <p>M&V 計畫書必須在<strong>動工前就簽字定案</strong>！不能等省電不如預期才改規則。</p>',
            '  </div>',
            '  <div class="sg-grid-3">',
            '    <div class="sg-card">',
            '      <h4>📅 基準期長度決定</h4>',
            '      <p>必須完整涵蓋設備的<strong>所有正常運作週期</strong>（例如空調要跨冬夏兩季，通常取 <strong>12 個月</strong>；24 小時穩定運轉的泵浦則可縮短為數週）。</p>',
            '    </div>',
            '    <div class="sg-card">',
            '      <h4>📈 獨立變數 vs 靜態因子</h4>',
            '      <p><strong>獨立變數（會天天變）：</strong>外氣溫度、產量、稼動率 ➔ 放進迴歸公式做「例行調整」。<br><strong>靜態因子（理論上不該變）：</strong>廠房面積、樓層數、排班制度、設備台數 ➔ 一旦改變就觸發「非例行調整（NRA）」。</p>',
            '    </div>',
            '    <div class="sg-card">',
            '      <h4>💰 M&V 預算編列原則</h4>',
            '      <p>花錢買電表不能比省下的電費還貴！IPMVP 原則：<strong>M&V 總預算應低於年度節能收益的 10%</strong>（實務黃金區間約 3% 至 10%）。</p>',
            '    </div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T3-A2',
          badge: '單元四【導管理】',
          title: '量測品保與 EMS 建置：精確度 vs 準確度（射箭比喻）、儀器校正與 SRSS 計算器',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-green">',
            '    <div class="sg-box-title">🎯 高中生白話辨析：射箭密集度（Precision）vs 命中紅心（Accuracy）</div>',
            '    <ul>',
            '      <li><strong>精確度（Precision，重複性）：</strong>你射了 10 支箭全部緊緊聚在靶的左上角，代表「每次讀數都很穩定、隨機雜訊小」（對應 <strong>A 類不確定度</strong>）。</li>',
            '      <li><strong>準確度（Accuracy，無偏誤）：</strong>箭平均落在「靶心正中央」，沒有系統性偏左或偏右（對應 <strong>儀器校正與 B 類不確定度</strong>）。</li>',
            '      <li><strong>實務鐵則：</strong>儀器必須依規定<strong>定期送校（Calibration）</strong>並保存校正報告，否則電表再穩定（高精確度）也只是穩定地報錯數字（低準確度）！</li>',
            '    </ul>',
            '  </div>',
            '  <div class="sg-box sg-box-red">',
            '    <div class="sg-box-title">🚫 實驗室 QA/QC 鐵則：嚴禁事後挑數據（Cherry-picking）紅線</div>',
            '    <p>比照環境檢測實驗室品保（QA/QC）規範，所有資料篩選與異常剔除門檻必須在<strong>動工前的 M&amp;V 計畫書</strong>中白紙黑字定案！<strong>嚴禁事後挑數據（Cherry-picking）</strong>——絕不可在報告期看到省電不如預期後，才回頭刪除高耗電日或離群點來硬湊 R² 大於或等於 0.75 或壓低 CV(RMSE)。任何資料剔除均須檢附不可偽造的現場物理故障佐證（如電表斷線日誌、跳電工單或校正異常紀錄）並全程透明揭露。</p>',
            '  </div>',
            '  <div class="sg-box">',
            '    <div class="sg-box-title">🖥️ EMS 能源管理系統建置實務與資料儲存架構</div>',
            '    <p><strong>三層架構：</strong>① 現場感測器與智慧電表（CT/PT 比例不可設錯） ➔ ② 通訊閘道器 Gateway（Modbus / BACnet 協定，斷線時須具備本機暫存功能） ➔ ③ 中央資料庫與備份伺服器（建議採 15 分鐘或小時紀錄，原始資料與校正紀錄應至少保留至合約結束後數年備查）。</p>',
            '  </div>',
            '  <div class="sg-calc" data-sg-calc="t3-srss">',
            '    <div class="sg-calc-title">🧮 極簡試算器：儀表 SRSS 合成誤差與 M&V 預算佔比（小於 10%）檢核</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>冰水流量計誤差 (正負 %)</label><input type="number" data-sg-in="eFlow" value="2.0" step="0.1" min="0"></div>',
            '      <div class="sg-field"><label>供水溫度計誤差 (正負 %)</label><input type="number" data-sg-in="eSup" value="1.0" step="0.1" min="0"></div>',
            '      <div class="sg-field"><label>回水溫度計誤差 (正負 %)</label><input type="number" data-sg-in="eRet" value="1.0" step="0.1" min="0"></div>',
            '      <div class="sg-field"><label>年度預計節能收益 (萬元)</label><input type="number" data-sg-in="annualSave" value="200" min="1"></div>',
            '      <div class="sg-field"><label>M&V 計畫總預算 (萬元)</label><input type="number" data-sg-in="mvCost" value="12" min="0"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T3-A3',
          badge: '國際標準對照',
          title: '三大國際標準專有名詞對照表：ISO 50001 / ISO 50006 / ISO 50015',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-table-wrap">',
            '    <table class="sg-table">',
            '      <thead><tr><th>國際標準</th><th>核心定位</th><th>必考專有名詞與白話解釋</th></tr></thead>',
            '      <tbody>',
            '        <tr><td><strong>ISO 50001</strong></td><td>能源管理系統（EnMS）總架構</td><td>採 <strong>PDCA</strong>（Plan-Do-Check-Act）持續改善循環，識別 <strong>SEU（重大能源使用）</strong>並指派管理責任。</td></tr>',
            '        <tr><td><strong>ISO 50006</strong></td><td><strong>EnB</strong> 與 <strong>EnPI</strong> 量化指南</td><td><strong>EnB（能源基線）</strong>是比較基準（相當於 IPMVP 基準線）；<strong>EnPI（能源績效指標）</strong>是成績單（例如 kWh/件、kW/RT），須用統計模型歸一化相關變數。</td></tr>',
            '        <tr><td><strong>ISO 50015</strong></td><td>能源績效量測與驗證（M&V）</td><td>將 IPMVP 原則轉化為 ISO 稽核語言，規範量測計畫、邊界、調整與不確定度揭露，是第三方查驗的黃金準則。</td></tr>',
            '      </tbody>',
            '    </table>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T3-A4',
          badge: '觀念演練',
          title: '觀念情境互動演練（點擊選項即時批改）',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-drill-card" data-sg-question="T3-Q1">',
            '    <div class="sg-drill-q">情境 1：電表因為忘了設定 CT 比值，連續 30 天都很穩定地讀出實際用電量的一半（誤差固定少 50%）。請問這台電表的狀態屬於哪一種？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T3-Q1" data-sg-correct="false">A. 高準確度（High Accuracy）、低精確度（Low Precision）</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T3-Q1" data-sg-correct="true">B. 高精確度（集中穩定），但低準確度（嚴重偏離真實靶心）</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T3-Q1" data-sg-correct="false">C. 兩者皆高，屬於正常誤差</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T3-Q1" data-sg-msg="射箭比喻秒殺題：箭全部聚在一起（高精確度），但全部射偏靶心 50%（低準確度）！"></div>',
            '  </div>',
            '  <div class="sg-drill-card" data-sg-question="T3-Q2">',
            '    <div class="sg-drill-q">情境 2：某節能專案每年可省下 100 萬元電費，但顧問提出的 M&V 方案需要安裝 18 萬元的精密儀表與監測費。這符合 IPMVP 原則嗎？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T3-Q2" data-sg-correct="false">A. 符合，M&V 越貴越準越好</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T3-Q2" data-sg-correct="true">B. 不符合，M&V 預算佔比達 18%，已超過「應低於節能收益 10%」的成本效益紅線</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T3-Q2" data-sg-correct="false">C. 只要業主簽字就一定沒問題，與預算比例無關</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T3-Q2" data-sg-msg="IPMVP 實務原則：M&V 成本必須低於節能收益的 10%，超過時應考慮簡化邊界或改採 Option A。"></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        }
      ]
    },

    T4: {
      id: 'T4',
      title: 'T4｜M&V 統計學與數學計算（高中生白話 One-by-One 拆解）',
      subtitle: '用「考卷平均分數與離散度」秒懂 R²、CV(RMSE)、NMBE、90/10 抽樣 FPC、A/B 類不確定度與 CUSUM/FSU',
      accordions: [
        {
          id: 'T4-A1',
          badge: '迴歸適配度',
          title: '單變數／多元線性迴歸與適配度：R² 大於或等於 0.75、CV(RMSE) 小於 15% 或 20%、NMBE 正負 5% 以內、|t| 大於或等於 2.0',
          defaultOpen: true,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-nb-bar">',
            '    <span class="sg-badge">T4 核心知識卡</span>',
            '    <button type="button" class="sg-nb-btn" data-sg-notebook="T4">📓 串接 Gemini Notebook 深度追問</button>',
            '  </div>',
            '  <div class="sg-box sg-box-blue">',
            '    <div class="sg-box-title">💡 高中生「考卷平均分數與離散度」比喻</div>',
            '    <p>想像你在猜班上同學的數學成績（基準線模型）：<br>• <strong>R²（判定係數大於或等於 0.75）：</strong>你猜的公式能解釋多少比例的成績變化，至少要答對 75% 的變化趨勢！<br>• <strong>CV(RMSE)（變異係數小於 15% 或 20%）：</strong>預測分數與實際分數的「離散標準差」除以「班平均分數」，代表猜題的搖晃程度；月度模型門檻為小於或等於 15%（日資料或小時資料實務通常要求小於 20%）。<br>• <strong>NMBE（平均偏誤正負 5% 以內）：</strong>全部同學猜完後的「總平均偏高或偏低」，不能系統性偏心超過正負 5%。<br>• <strong>|t| 值（大於或等於 2.0）：</strong>你選的自變數（例如溫度、產量）是不是真的有影響力，還是純粹瞎猜？絕對值要大於或等於 2.0 才算及格！</p>',
            '  </div>',
            '  <div class="sg-stepper" data-sg-stepper="T4-reg">',
            '    <div class="sg-step-tabs">',
            '      <button type="button" class="sg-step-btn is-active" data-sg-step-btn="1">Step 1：檢核 |t| 與 R²</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="2">Step 2：計算 CV(RMSE)</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="3">Step 3：計算樣本外 NMBE</button>',
            '    </div>',
            '    <div class="sg-step-panel is-open" data-sg-step-panel="1">',
            '      <p><strong>Step 1：</strong>某月度迴歸模型 y 等於 50,000 加上 1,200 乘以外氣溫度，查表得溫度係數 t 統計量為 4.5（|t| 大於或等於 2.0 通過），R² 等於 0.86（大於或等於 0.75 通過）。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="2">下一步：進入 Step 2 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="2">',
            '      <p><strong>Step 2：</strong>已知 12 個月平均用電量為 80,000 kWh，模型均方根誤差 RMSE 等於 6,400 kWh。CV(RMSE) 等於（6,400 除以 80,000）乘以 100%，等於 <strong>8.0%</strong>（小於或等於 15% 通過）。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="3">下一步：進入 Step 3 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="3">',
            '      <p><strong>Step 3：</strong>12 個月「實際減去預測」的誤差總和為正 19,200 kWh。NMBE 等於 19,200 除以（12 乘以 80,000）再乘以 100%，等於 <strong>正 2.0%</strong>（落在正負 5% 內，無系統性偏差！）。</p>',
            '    </div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T4-A2',
          badge: '90/10 抽樣',
          title: '抽樣數量計算（90/10 法則基準數 n0 等於 68 與 FPC）、標準誤與信賴區間',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-formula">無限母體樣本數公式：n0 等於（Z 乘以 CV 除以 e）的平方 ｜ 有限母體修正（FPC）：n 等於（N 乘以 n0）除以（N 加上 n0 減去 1）</div>',
            '  <div class="sg-stepper" data-sg-stepper="T4-samp">',
            '    <div class="sg-step-tabs">',
            '      <button type="button" class="sg-step-btn is-active" data-sg-step-btn="1">Step 1：為何 90/10 是 68？</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="2">Step 2：套用有限母體 FPC</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="3">Step 3：標準誤與信賴區間</button>',
            '    </div>',
            '    <div class="sg-step-panel is-open" data-sg-step-panel="1">',
            '      <p><strong>Step 1：</strong>90/10 法則代表「90% 信賴水準（Z 等於 1.645）、正負 10% 容許誤差（e 等於 0.10）」，若未知變異數保守取 CV 等於 0.5，則 n0 等於（1.645 乘以 0.5 除以 0.10）的平方等於 67.65，進位為 <strong>68 台</strong>！</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="2">下一步：進入 Step 2 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="2">',
            '      <p><strong>Step 2：</strong>若現場總共只有 N 等於 100 台馬達，不必傻傻量 68 台！套用 FPC：n 等於（100 乘以 68）除以（100 加上 68 減去 1），等於 <strong>41 台</strong>。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="3">下一步：進入 Step 3 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="3">',
            '      <p><strong>Step 3：</strong>標準誤 SE 等於樣本標準差除以根號 n；若要算信賴區間，則是「樣本平均值加減 Z 乘以標準誤再乘以有限母體修正係數」。樣本數越大，區間就越窄越精準！</p>',
            '    </div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T4-A3',
          badge: 'A/B 類不確定度',
          title: 'A 類不確定度（統計隨機誤差）vs B 類不確定度（儀表精度）與 RSS 合成',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-grid-2">',
            '    <div class="sg-card">',
            '      <h4>🎲 A 類不確定度（Type A）</h4>',
            '      <p>來自<strong>統計抽樣、重複量測或迴歸殘差的隨機跳動</strong>（例如只抽測 41 台馬達而沒全測造成的抽樣標準誤）。可靠「多測幾台／增加樣本數」來縮小。</p>',
            '    </div>',
            '    <div class="sg-card">',
            '      <h4>📏 B 類不確定度（Type B）</h4>',
            '      <p>來自<strong>儀表規格書（Data Sheet）或校正證書上的固有精度誤差</strong>（例如電表標示正負 1.5%、溫度計標示正負 0.2 度）。多測幾次也消不掉，只能換更高級的儀表！</p>',
            '    </div>',
            '  </div>',
            '  <div class="sg-stepper" data-sg-stepper="T4-unc">',
            '    <div class="sg-step-tabs">',
            '      <button type="button" class="sg-step-btn is-active" data-sg-step-btn="1">Step 1：列出 A 類與 B 類</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="2">Step 2：平方相加開根號 (RSS)</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="3">Step 3：判斷節能是否顯著</button>',
            '    </div>',
            '    <div class="sg-step-panel is-open" data-sg-step-panel="1">',
            '      <p><strong>Step 1：</strong>假設抽樣與迴歸造成的 A 類相對不確定度為 4.0%，而電表與感測器規格書帶來的 B 類相對不確定度為 3.0%。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="2">下一步：進入 Step 2 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="2">',
            '      <p><strong>Step 2：</strong>獨立誤差不會同時往最壞方向跑，不可直接相加成 7%！正確算法為 RSS 方和根：根號（4 的平方加上 3 的平方）等於根號（16 加上 9），等於 <strong>5.0%</strong>。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="3">下一步：進入 Step 3 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="3">',
            '      <p><strong>Step 3：</strong>若本次總節電率為 15%，則節電不確定度比例（FSU）為 5% 除以 15% 等於 33.3%（小於或等於 50%），代表節能成果在統計上真實可信！</p>',
            '    </div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T4-A4',
          badge: '三大統計計算器',
          title: '極簡互動工具：CV(RMSE)/NMBE 檢定器、90/10 抽樣計算機、CUSUM 與 FSU 檢定器',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-calc" data-sg-calc="t4-stats">',
            '    <div class="sg-calc-title">🧮 工具 1：ASHRAE 14 模型適配度檢定器（CV(RMSE) 與 NMBE）</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>基準期樣本月數 (n)</label><input type="number" data-sg-in="nMonths" value="12" min="1"></div>',
            '      <div class="sg-field"><label>基準期月平均用電 (kWh)</label><input type="number" data-sg-in="yBar" value="80000" min="1"></div>',
            '      <div class="sg-field"><label>模型均方根誤差 RMSE (kWh)</label><input type="number" data-sg-in="rmse" value="6400" min="0"></div>',
            '      <div class="sg-field"><label>誤差總和 (實際減預測, kWh)</label><input type="number" data-sg-in="sumErr" value="19200"></div>',
            '      <div class="sg-field"><label>專案預期節電率 (%)</label><input type="number" data-sg-in="savePct" value="18" step="0.5" min="0"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '  </div>',
            '  <div class="sg-calc" data-sg-calc="t4-sampling">',
            '    <div class="sg-calc-title">🧮 工具 2：90/10 抽樣與有限母體修正（FPC）及信賴區間計算機</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>母體總數 N</label><input type="number" data-sg-in="pop" value="100" min="1"></div>',
            '      <div class="sg-field"><label>Z 值 (90%為 1.645, 95%為 1.96)</label><input type="number" data-sg-in="z" value="1.645" step="0.005" min="0.1"></div>',
            '      <div class="sg-field"><label>變異係數 CV</label><input type="number" data-sg-in="cvS" value="0.5" step="0.05" min="0.05"></div>',
            '      <div class="sg-field"><label>容許相對誤差 e</label><input type="number" data-sg-in="prec" value="0.1" step="0.01" min="0.01"></div>',
            '      <div class="sg-field"><label>單台平均耗電量 (kWh)</label><input type="number" data-sg-in="meanVal" value="1200" min="1"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '  </div>',
            '  <div class="sg-calc" data-sg-calc="t4-cusum">',
            '    <div class="sg-calc-title">🧮 工具 3：CUSUM 累積和趨勢與 FSU 節能不確定度檢定器</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>第 1 月差值 (實測減基準)</label><input type="number" data-sg-in="m1" value="-4000" step="500"></div>',
            '      <div class="sg-field"><label>第 2 月差值 (實測減基準)</label><input type="number" data-sg-in="m2" value="-5500" step="500"></div>',
            '      <div class="sg-field"><label>第 3 月差值 (實測減基準)</label><input type="number" data-sg-in="m3" value="-6200" step="500"></div>',
            '      <div class="sg-field"><label>年節電量估計值 (kWh)</label><input type="number" data-sg-in="fsuSave" value="120000" min="1"></div>',
            '      <div class="sg-field"><label>總合成不確定度 (kWh)</label><input type="number" data-sg-in="fsuUnc" value="36000" min="0"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '    <div class="sg-nb-bar"><button type="button" class="sg-nb-btn" data-sg-notebook="T4">📓 串接 Gemini Notebook 深度追問</button></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T4-A5',
          badge: '觀念演練',
          title: '觀念情境互動演練（點擊選項即時批改）',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-drill-card" data-sg-question="T4-Q1">',
            '    <div class="sg-drill-q">情境 1：工程師用 12 個月電費資料建出迴歸模型，算得 R² 等於 0.88、NMBE 等於正 1.2%，但 CV(RMSE) 高達 22%。請問這個模型可以直接當作 Option C 基準線嗎？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T4-Q1" data-sg-correct="false">A. 可以，只要 R² 大於 0.75 就夠了</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T4-Q1" data-sg-correct="true">B. 不可以！月度模型 CV(RMSE) 必須小於或等於 15%，22% 代表離散度過高</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T4-Q1" data-sg-correct="false">C. 可以，只要把基準期縮短成 2 個月就會過關</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T4-Q1" data-sg-msg="ASHRAE 14 月資料門檻：CV(RMSE) 小於或等於 15%（日/小時模型小於 20%）且 NMBE 在正負 5% 內，兩項都要同時達標！"></div>',
            '  </div>',
            '  <div class="sg-drill-card" data-sg-question="T4-Q2">',
            '    <div class="sg-drill-q">情境 2：在 CUSUM（累積和）圖表中，若計算方式為「實際用電減去基準線預測」，當圖表曲線呈現「持續穩定往下掉」的斜坡時，代表什麼意義？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T4-Q2" data-sg-correct="true">A. 實際用電持續少於基準線，代表節能措施正在穩定省電！</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T4-Q2" data-sg-correct="false">B. 設備已經故障，耗電量持續惡化</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T4-Q2" data-sg-correct="false">C. 電表斷線需要重新計算 FPC</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T4-Q2" data-sg-msg="實測小於基準線代表負值，負值一直累加就會讓 CUSUM 曲線穩定往下走，是節能成功的最佳視覺證據！"></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T4-A6',
          badge: '雙重調整實算',
          title: '雙重調整（例行與非例行）串聯範疇二減碳量實算（0.466 kg CO2e/度）',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-blue">',
            '    <div class="sg-box-title">💡 高中生白話：為什麼要「雙重調整」再算減碳？</div>',
            '    <p>今年天氣比較熱、產量比較高（<strong>例行調整</strong>），廠內又新裝了一條包裝產線（<strong>非例行調整 NRA</strong>），若直接拿「去年電表」減去「今年電表」，會把沒裝新設備時的舊用電跟今年亂比！必須先用雙重調整算出<strong>「平行宇宙基準線」</strong>，才能算出真實節電量與<strong>範疇二（Scope 2）減碳量</strong>。</p>',
            '  </div>',
            '  <div class="sg-stepper" data-sg-stepper="T4-dual">',
            '    <div class="sg-step-tabs">',
            '      <button type="button" class="sg-step-btn is-active" data-sg-step-btn="1">Step 1：例行與非例行雙重調整</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="2">Step 2：算出真實節電量</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="3">Step 3：串聯範疇二減碳實算</button>',
            '    </div>',
            '    <div class="sg-step-panel is-open" data-sg-step-panel="1">',
            '      <p><strong>情境題目：</strong>某廠基準期月用電為 <strong>100,000 度</strong>。報告期電表實測為 <strong>88,000 度</strong>；依迴歸模型算出氣溫與產量增加造成的「例行調整增加 <strong>15,000 度</strong>」，加上廠內新設包裝機組造成的「非例行調整 NRA 增加 <strong>8,000 度</strong>」。</p>',
            '      <p><strong>Step 1 算式：</strong>平行宇宙調整後基準線等於 100,000 加上 15,000 再加上 8,000，等於 <strong>123,000 度（kWh）</strong>。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="2">下一步：進入 Step 2 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="2">',
            '      <p><strong>Step 2 算式：</strong>真實規避能源使用（節電量）等於調整後基準線 123,000 減去報告期實測 88,000，等於 <strong>35,000 度（kWh）</strong>（節電率等於 35,000 除以 123,000 乘以 100%，等於 <strong>28.5%</strong>）。</p>',
            '      <p><strong>防錯提醒：</strong>若忘記做雙重調整，只用 100,000 減去 88,000 等於 12,000 度，會嚴重低估節能績效！</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="3">下一步：進入 Step 3 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="3">',
            '      <p><strong>Step 3 算式：</strong>套用經濟部能源署電力排碳係數 <strong>0.466 公斤二氧化碳當量／度</strong>：<br>減碳量（公斤）等於 35,000 度乘以 0.466，等於 <strong>16,310 公斤二氧化碳當量</strong><br>換算公噸等於 16,310 除以 1,000，等於 <strong>16.31 公噸二氧化碳當量</strong>（可直接計入範疇二減碳績效）！</p>',
            '    </div>',
            '  </div>',
            '</div>'
          ].join('\n')
        }
      ]
    },

    T5: {
      id: 'T5',
      title: 'T5｜關鍵議題與例外狀況處理',
      subtitle: '數據缺失補值與禁挑數據紅線、非例行調整（NRA）正負號邏輯與實務計算',
      accordions: [
        {
          id: 'T5-A1',
          badge: '數據缺失與紅線',
          title: '數據缺失（Missing Data）與異常值處理：補值原則與禁挑數據紅線',
          defaultOpen: true,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-nb-bar">',
            '    <span class="sg-badge">T5 核心知識卡</span>',
            '    <button type="button" class="sg-nb-btn" data-sg-notebook="T5">📓 串接 Gemini Notebook 深度追問</button>',
            '  </div>',
            '  <div class="sg-box sg-box-red">',
            '    <div class="sg-box-title">🚫 IPMVP 絕對紅線：嚴禁挑選數據（Cherry-picking）</div>',
            '    <p>絕不可以因為某幾天的省電效果不好看，就隨便把那幾天當成「異常值」刪除！所有剔除或修補的資料點，都必須有明確的<strong>物理故障證據（如電表斷線紀錄、跳電維修單）</strong>，並在 M&V 報告中透明揭露。</p>',
            '  </div>',
            '  <div class="sg-grid-2">',
            '    <div class="sg-card">',
            '      <h4>🩹 短時間斷線內插補值</h4>',
            '      <p>若通訊閘道器短暫斷線 1 至 2 小時，可用斷線前後時段的平均（線性內插），或參考同一星期相同運作班別的平均值進行補值。</p>',
            '    </div>',
            '    <div class="sg-card">',
            '      <h4>🛡️ 缺失資料保守性原則</h4>',
            '      <p>若資料遺失無法修復且對節能量有爭議，依 IPMVP 保守性原則：<strong>基準期缺失取較低估的值、報告期缺失取較高估的值</strong>，寧可少算節電量，也不可虛報。</p>',
            '    </div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T5-A2',
          badge: 'NRA 調整實務',
          title: '非例行調整（NRA）：新增負載加回（正向）、空置拆除扣減（負向）與 NRA 計算機',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-amber">',
            '    <div class="sg-box-title">⚖️ 一句話記住 NRA 正負號：把報告期多出來的算進基準線、少掉的扣掉！</div>',
            '    <ul>',
            '      <li><strong>新增負載加回節電（正向加回）：</strong>例如建築物擴建樓層、新增自動化產線、或是 IEQ 室內環境品質要求提高照度（Lux）與降低室溫設定 ➔ 基準線原本沒這些耗電，必須<strong>加回基準線</strong>，才不會讓新增設備吃掉節電功勞。</li>',
            '      <li><strong>空置拆除從節電扣減（負向扣減）：</strong>例如某層樓空置停租、舊產線拆除停機 ➔ 沒開機本來就不會用電，必須<strong>從基準線扣減</strong>，才不會把「沒生產」誤算成「節能功勞」！</li>',
            '    </ul>',
            '  </div>',
            '  <div class="sg-stepper" data-sg-stepper="T5">',
            '    <div class="sg-step-tabs">',
            '      <button type="button" class="sg-step-btn is-active" data-sg-step-btn="1">Step 1：盤點新增與停機負載</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="2">Step 2：修正基準線</button>',
            '      <button type="button" class="sg-step-btn" data-sg-step-btn="3">Step 3：算出真實節電量</button>',
            '    </div>',
            '    <div class="sg-step-panel is-open" data-sg-step-panel="1">',
            '      <p><strong>情境：</strong>基準線模型算出本月原本應耗電 200,000 kWh。但本月廠內發生兩件大事：① 新裝一台不在原計畫內的高耗能烘箱（多耗電 15,000 kWh）；② 二樓舊包裝線整條拆除空置（少用 10,000 kWh）。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="2">下一步：進入 Step 2 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="2">',
            '      <p><strong>Step 2 算式：</strong>淨 NRA 等於 15,000 減去 10,000，等於正向增加 5,000 kWh。調整後基準線等於 200,000 加上 5,000，等於 <strong>205,000 kWh</strong>。</p>',
            '      <button type="button" class="sg-step-next" data-sg-step-next="3">下一步：進入 Step 3 ➔</button>',
            '    </div>',
            '    <div class="sg-step-panel" data-sg-step-panel="3">',
            '      <p><strong>Step 3 算式：</strong>若本月實際電表抄表為 165,000 kWh，則真實節電量等於 205,000 減去 165,000，等於 <strong>40,000 kWh</strong>。</p>',
            '    </div>',
            '  </div>',
            '  <div class="sg-calc" data-sg-calc="t5-nra">',
            '    <div class="sg-calc-title">🧮 極簡互動工具：NRA 正負號計算機</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>基準線模型預測值 (kWh)</label><input type="number" data-sg-in="predBase" value="200000" min="1"></div>',
            '      <div class="sg-field"><label>報告期實測用電 (kWh)</label><input type="number" data-sg-in="repActual" value="165000" min="0"></div>',
            '      <div class="sg-field"><label>新增負載／產線擴建 (正向加回)</label><input type="number" data-sg-in="addLoad" value="15000" min="0"></div>',
            '      <div class="sg-field"><label>空置拆除／停機減產 (負向扣減)</label><input type="number" data-sg-in="dropLoad" value="10000" min="0"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T5-A3',
          badge: '觀念演練',
          title: '觀念情境互動演練（點擊選項即時批改）',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-drill-card" data-sg-question="T5-Q1">',
            '    <div class="sg-drill-q">情境 1：商辦 3 樓在節能專案進行到一半時，整層租戶退租並完全斷電空置（原本每月用電約 12,000 度）。在做 Option C 全棟總表 M&V 時應如何處理？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T5-Q1" data-sg-correct="false">A. 不必處理，直接把退租省下的電算成 ESCO 節能績效</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T5-Q1" data-sg-correct="true">B. 必須執行非例行調整（NRA），從基準線扣除 12,000 度（負向調整）</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T5-Q1" data-sg-correct="false">C. 將 12,000 度加回基準線，讓節電量變多</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T5-Q1" data-sg-msg="空置或拆除屬於靜態因子減少，沒人住本來就不會用電，必須從基準線扣減（－12,000 度）才公平！"></div>',
            '  </div>',
            '  <div class="sg-drill-card" data-sg-question="T5-Q2">',
            '    <div class="sg-drill-q">情境 2：報告期某週二的日用電量突然特別高，M&V 工程師查無電表故障或產線異常紀錄，卻打算直接刪除該筆資料讓迴歸更漂亮。這樣合乎規範嗎？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T5-Q2" data-sg-correct="false">A. 合理，只要讓 CV(RMSE) 變小就可以刪</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T5-Q2" data-sg-correct="true">B. 違反 IPMVP！嚴禁無物理證據任意挑選或刪除數據（Cherry-picking）</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T5-Q2" data-sg-correct="false">C. 只要改成 0 度就沒問題</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T5-Q2" data-sg-msg="只有明確證實感測器故障、電表斷線或非例行事件時才能調整或內插補值，絕不可任意刪資料！"></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        }
      ]
    },

    T6: {
      id: 'T6',
      title: 'T6｜案例演練與考前模擬（四大系統與實務）',
      subtitle: '空調無塵室、空壓系統、泵浦風機、電力系統與台電計費陷阱、再生能源法規邊界及 ROI/NPV 試算',
      accordions: [
        {
          id: 'T6-A1',
          badge: '四大系統實務',
          title: '四大系統實務與量測工具：空調與無塵室、空壓系統、泵浦與風機、電力系統與台電計費陷阱',
          defaultOpen: true,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-nb-bar">',
            '    <span class="sg-badge">T6 核心知識卡</span>',
            '    <button type="button" class="sg-nb-btn" data-sg-notebook="T6">📓 串接 Gemini Notebook 深度追問</button>',
            '  </div>',
            '  <div class="sg-tabs" data-sg-tabs="T6-util">',
            '    <div class="sg-tab-bar">',
            '      <button type="button" class="sg-tab-btn is-active" data-sg-tab-btn="hvac">1. 空調與無塵室</button>',
            '      <button type="button" class="sg-tab-btn" data-sg-tab-btn="air">2. 空壓系統</button>',
            '      <button type="button" class="sg-tab-btn" data-sg-tab-btn="pump">3. 泵浦與風機</button>',
            '      <button type="button" class="sg-tab-btn" data-sg-tab-btn="power">4. 電力系統與台電陷阱</button>',
            '    </div>',
            '    <div class="sg-tab-panel is-open" data-sg-tab-panel="hvac">',
            '      <h4>❄️ 空調與高科技無塵室實務（省電幅度、水垢、流量溫差量測與低溫差陷阱）</h4>',
            '      <ul>',
            '        <li><strong>冰水出水溫度調高：</strong>冰水出水溫度每調高 1 度（1°C），主機壓縮機壓縮比下降，約可<strong>省電 2% 至 3%</strong>（實務須同步確認製程與除濕露點需求）。</li>',
            '        <li><strong>冷凝器水垢致命傷：</strong>冷凝器銅管水垢累積達 <strong>1 公釐（mm）</strong>時，熱傳效率大幅惡化，主機<strong>耗電增加 10% 以上</strong>！定期洗管與水質管理是最低成本的節能關鍵。</li>',
            '        <li><strong>現場量測儀器配置：</strong>採用<strong>外夾式超音波流量計</strong>（免停機切管即可量測冰水流量）搭配<strong>精密 RTD 溫度計</strong>（白金電阻測溫體）量測供水與回水溫差。</li>',
            '        <li><strong>低溫差 RSS 誤差放大陷阱與效率換算：</strong>1 冷凍噸（RT）等於 3.517 kW 製冷量，性能係數 COP 等於 3.517 除以每冷凍噸耗電（kW/RT）。冰水設計溫差通常為 5°C（供水 7°C、回水 12°C）；若旁通閥異常導致溫差掉到 1.5°C，兩支溫度計各正負 0.2°C 的固定誤差經方和根（RSS）合成後，除以小分母 1.5°C 會讓計算出的冷凍噸誤差<strong>暴增超過 18%</strong>，同時讓水泵多做白工！</li>',
            '      </ul>',
            '    </div>',
            '    <div class="sg-tab-panel" data-sg-tab-panel="air">',
            '      <h4>💨 空壓系統實務（降壓省電、管路洩漏、進氣溫度、熱質式流量計與比功率）</h4>',
            '      <ul>',
            '        <li><strong>降低吐出壓力：</strong>吐出壓力每降低 <strong>1 公斤每平方公分</strong>（1 kg/cm²，約 1 bar），空壓機約可<strong>省電 6% 至 8%</strong>，並同步減少管網漏氣量。</li>',
            '        <li><strong>管路洩漏率與超音波定位：</strong>工廠壓縮空氣管路洩漏率常見高達 <strong>15% 至 30%</strong>，現場須使用<strong>超音波測漏儀</strong>精準定位接頭、法蘭與氣動閥件漏氣點並修補。</li>',
            '        <li><strong>進氣溫度效應：</strong>空壓機<strong>進氣溫度每降低 3 度（3°C）</strong>，空氣密度提高，壓縮效率約可<strong>提升 1%</strong>（應將吸氣口引導至陰涼通風處）。</li>',
            '        <li><strong>量測工具與比功率計算：</strong>現場採用<strong>熱質式氣體流量計</strong>量測真實產氣量（CMM），<strong>比功率</strong>等於空壓機總實測功率（kW）除以產氣量（CMM），數值越低越省電（優質水準約 5.5 至 6.5 kW/CMM）。</li>',
            '      </ul>',
            '    </div>',
            '    <div class="sg-tab-panel" data-sg-tab-panel="pump">',
            '      <h4>🔄 泵浦與風機實務（相似定律三次方實算、微差壓計與紅外線轉速計）</h4>',
            '      <ul>',
            '        <li><strong>相似定律三大比例關係：</strong>① <strong>流量</strong>與轉速的<strong>一次方</strong>成正比；② <strong>揚程（或靜壓）</strong>與轉速的<strong>平方</strong>成正比；③ <strong>軸功率</strong>與轉速的<strong>三次方</strong>成正比。</li>',
            '        <li><strong>三次方省電實算：</strong>加裝變頻器將轉速降為原本的 <strong>0.8 倍（80%）</strong>時，軸功率降為 0.8 乘以 0.8 乘以 0.8 等於 <strong>0.512 倍</strong>，理論上可<strong>省電約 48.8%</strong>（省下將近一半電力）！</li>',
            '        <li><strong>現場量測工具：</strong>以<strong>微差壓計</strong>量測風機或泵浦前後壓差，並搭配<strong>紅外線轉速計</strong>實測轉軸轉速，驗證變頻調速後之流量與節電曲線。</li>',
            '        <li><strong>照明與互動效應提醒：</strong>照明改善須兼顧作業面照度（Lux）符合安全標準並計入空調互動效應；熱泵熱水系統 COP 可達 3.0 至 4.0，可大幅取代電熱與燃油鍋爐。</li>',
            '      </ul>',
            '    </div>',
            '    <div class="sg-tab-panel" data-sg-tab-panel="power">',
            '      <h4>⚡ 電力系統與台電計費陷阱（功因獎懲、超約 2 倍／3 倍罰款、CT 方向與相序）</h4>',
            '      <ul>',
            '        <li><strong>功率因數（PF）與台電獎懲：</strong>生啤酒比喻中，視在功率（kVA）是整杯容量、實功（kW）是酒水、虛功（kVAR）是泡沫，PF 等於實功除以視在功率。台電規定功率因數<strong>高於 80% 時，每高 1% 減收千分之 1.5 電費</strong>（高於 95% 不再加碼）；低於 80% 則每低 1% 加收千分之 3 電費。加裝電容器消泡可省電費並降銅損。</li>',
            '        <li><strong>超約罰款階梯陷阱（15 分鐘平均需量）：</strong>台電以每 15 分鐘平均需量計收基本電費；若超過契約容量，<strong>超約 10% 以內部分按 2 倍計收基本電費</strong>，<strong>超過 10% 部分按 3 倍計收基本電費</strong>！導入 EMS 需量卸載控制是避免天價罰款的關鍵。</li>',
            '        <li><strong>三相電力分析儀接線鐵則：</strong>現場量測必須確認<strong>相序一致</strong>（電壓夾與電流勾對應同一相），且<strong>比流器（CT）箭頭必須指向負載端</strong>；若 CT 裝反，功率與電度讀數會變成<strong>負值</strong>（或相角錯誤），導致 M&amp;V 數據報廢！</li>',
            '      </ul>',
            '    </div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T6-A2',
          badge: '綠電法規與防雷',
          title: '再生能源與法規邊界：《再生能源發展條例》用電大戶、T-REC 電證合一、《電業法》削峰填谷 vs 物理節電',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-box sg-box-green">',
            '    <div class="sg-box-title">☀️ 《再生能源發展條例》用電大戶義務申報、綠電匹配與 T-REC 電證合一</div>',
            '    <ul>',
            '      <li><strong>用電大戶義務申報（契約容量達 5,000 kW 以上）：</strong>依《再生能源發展條例》規定，契約容量達 <strong>5,000 kW 以上</strong>的用電大戶，須設置或採購契約容量 <strong>10%</strong> 的再生能源義務容量（四選一：自設創能設備、設置儲能設備、購買綠電憑證或繳納代金），並定期向主管機關辦理<strong>義務申報與提報執行計畫書</strong>。</li>',
            '      <li><strong>綠電匹配與 T-REC 電證合一：</strong>依《再生能源發展條例》與《電業法》綠電直轉供機制採購太陽能或風電時，須留意發電端與用電端的<strong>時間匹配（Time-Matching，如 15 分鐘或小時匹配）</strong>，避免日間餘電浪費；台灣再生能源憑證（<strong>T-REC</strong>）採「<strong>電證合一</strong>」核發，每 1,000 度（1 MWh）綠電核發 1 張憑證，可用於抵減範疇二（Scope 2）電力排碳。</li>',
            '      <li><strong>前瞻減碳趨勢：</strong>除物理節電外，高溫製程與難減排產業正導入<strong>綠氫／藍氫替代燃料、生質能鍋爐</strong>，以及<strong>碳捕捉、利用與封存（CCUS）</strong>技術。</li>',
            '    </ul>',
            '  </div>',
            '  <div class="sg-box sg-box-red">',
            '    <div class="sg-box-title">⚡ 考場超級防雷：《電業法》削峰填谷（時間電價）vs IPMVP 物理節電區分</div>',
            '    <p>依<strong>《電業法》時間電價（TOU）</strong>機制，將高耗能製程從「白天尖峰電價」移轉到「半夜離峰電價」生產，或用儲能電池進行<strong>削峰填谷</strong>，<strong>只會省下電費（元），總用電度數（kWh）甚至可能因電池充放電損耗而微幅上升！</strong><br>因此，IPMVP 的 M&amp;V 邊界必須嚴格區分<strong>《電業法》削峰填谷帶來的「電費節約額（元）」</strong>與<strong>IPMVP 認證的「物理節電量（kWh）」</strong>，絕不可把尖離峰移轉當成物理節電量或減碳量！</p>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T6-A3',
          badge: '互動計算器群組',
          title: '四大系統實務計算器：冰水低溫差 RSS 與 COP、泵浦三次方與空壓比功率、生啤酒功因與 ROI/NPV 試算',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-calc" data-sg-calc="t6-chiller">',
            '    <div class="sg-calc-title">🧮 試算器 1：冰水低溫差 RSS 誤差放大動態儀表與 COP 換算</div>',
            '    <div class="sg-quick-row">',
            '      <button type="button" class="sg-quick-btn" data-sg-preset="actualDt:1.5">🚨 1.5°C 低溫差紅區</button>',
            '      <button type="button" class="sg-quick-btn" data-sg-preset="actualDt:5.0">✅ 5.0°C 設計綠區</button>',
            '    </div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>設計滿載溫差 (°C)</label><input type="number" data-sg-in="designDt" value="5.0" step="0.5" min="0.1"></div>',
            '      <div class="sg-field"><label>現場實測溫差：<span data-sg-lbl="actualDt">1.5 °C</span></label><input type="range" data-sg-in="actualDt" value="1.5" step="0.1" min="1.0" max="6.5"></div>',
            '      <div class="sg-field"><label>單支溫度計誤差 (正負 °C)</label><input type="number" data-sg-in="sensorErr" value="0.2" step="0.05" min="0"></div>',
            '      <div class="sg-field"><label>冰水主機實測功率 (kW)</label><input type="number" data-sg-in="chillerKw" value="210" min="1"></div>',
            '      <div class="sg-field"><label>實測冷凍能力 (RT)</label><input type="number" data-sg-in="rtLoad" value="300" min="1"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '  </div>',
            '  <div class="sg-calc" data-sg-calc="t6-pump-air-pf">',
            '    <div class="sg-calc-title">🧮 試算器 2：泵浦變頻轉速三次方曲線（50%–100%）、空壓比功率與功因</div>',
            '    <div class="sg-quick-row">',
            '      <button type="button" class="sg-quick-btn" data-sg-preset="speedPct:80">⭐ 80% 轉速（省電 48.8%）</button>',
            '      <button type="button" class="sg-quick-btn" data-sg-preset="speedPct:60">💧 60% 低載（省電 78.4%）</button>',
            '      <button type="button" class="sg-quick-btn" data-sg-preset="speedPct:100">⚡ 100% 滿載</button>',
            '    </div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>泵浦原功率 (kW)</label><input type="number" data-sg-in="baseKw" value="50" min="0"></div>',
            '      <div class="sg-field"><label>變頻後轉速：<span data-sg-lbl="speedPct">80 %</span></label><input type="range" data-sg-in="speedPct" value="80" min="50" max="100" step="1"></div>',
            '      <div class="sg-field"><label>空壓機總功率 (kW)</label><input type="number" data-sg-in="compKw" value="150" min="0"></div>',
            '      <div class="sg-field"><label>空壓產氣量 (CMM)</label><input type="number" data-sg-in="cmm" value="24" step="0.5" min="0.1"></div>',
            '      <div class="sg-field"><label>生啤酒實功 (kW)</label><input type="number" data-sg-in="realKw" value="400" min="1"></div>',
            '      <div class="sg-field"><label>生啤酒虛功 (kVAR)</label><input type="number" data-sg-in="kvar" value="300" min="0"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '    <div class="sg-nb-bar"><button type="button" class="sg-nb-btn" data-sg-notebook="T6">📓 串接 Gemini Notebook 深度追問</button></div>',
            '  </div>',
            '  <div class="sg-calc" data-sg-calc="t6-roi">',
            '    <div class="sg-calc-title">🧮 試算器 3：節能投資 ROI 回收年限與 NPV 淨現值試算</div>',
            '    <div class="sg-calc-grid">',
            '      <div class="sg-field"><label>專案投資金額 (萬元)</label><input type="number" data-sg-in="capex" value="300" min="1"></div>',
            '      <div class="sg-field"><label>每年節省電費 (萬元)</label><input type="number" data-sg-in="annualRev" value="110" min="1"></div>',
            '      <div class="sg-field"><label>每年維運與 M&V 費 (萬元)</label><input type="number" data-sg-in="omCost" value="10" min="0"></div>',
            '      <div class="sg-field"><label>資金折現率 (%)</label><input type="number" data-sg-in="ratePct" value="5" step="0.5" min="0"></div>',
            '      <div class="sg-field"><label>評估年限 (年)</label><input type="number" data-sg-in="years" value="5" min="1" max="30"></div>',
            '    </div>',
            '    <div class="sg-calc-out" data-sg-out></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        },
        {
          id: 'T6-A4',
          badge: '觀念演練',
          title: '觀念情境互動演練（點擊選項即時批改）',
          defaultOpen: false,
          html: [
            '<div class="sg-wrap">',
            '  <div class="sg-drill-card" data-sg-question="T6-Q1">',
            '    <div class="sg-drill-q">情境 1：工廠加裝儲能電池，每天半夜離峰充電、白天尖峰放電，一年替公司省下 240 萬元電費，但總電表年用電度數反而增加 15,000 度。在 IPMVP 中這筆專案能認列多少「物理節電量（kWh）」？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T6-Q1" data-sg-correct="false">A. 把 240 萬元除以平均電價，換算成物理節電量</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T6-Q1" data-sg-correct="true">B. 物理節電量為 0（甚至微負），時間電價削峰填谷屬於「電費節約額」而非物理節電</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T6-Q1" data-sg-correct="false">C. 可直接折算為 T-REC 再生能源憑證</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T6-Q1" data-sg-msg="考場必考防雷題！削峰填谷／時間電價移轉只能認列「省電費（元）」，不能偽裝成減少用電度數（kWh）或減碳量。"></div>',
            '  </div>',
            '  <div class="sg-drill-card" data-sg-question="T6-Q2">',
            '    <div class="sg-drill-q">情境 2：空壓機原本設定壓力為 7.5 bar，經製程盤點後發現現場只需 6.5 bar 即可運作，於是將吐出壓力調降 1 公斤每平方公分（約 1 bar）。理論上約可節省多少百分比電力？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T6-Q2" data-sg-correct="true">A. 約 6% 至 8%（且同時減少管路漏氣量）</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T6-Q2" data-sg-correct="false">B. 完全不省電，只省壓縮空氣體積</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T6-Q2" data-sg-correct="false">C. 約 50%（符合三次方定律）</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T6-Q2" data-sg-msg="空壓節能黃金口訣：吐出壓力每降 1 公斤每平方公分（約 1 bar），空壓機耗電約減少 6% 至 8%！"></div>',
            '  </div>',
            '  <div class="sg-drill-card" data-sg-question="T6-Q3">',
            '    <div class="sg-drill-q">情境 3：工程師使用三相電力分析儀量測冰水主機用電時，發現螢幕顯示的功率讀數變成「負值」。最常見的接線錯誤是什麼？</div>',
            '    <div class="sg-drill-opts">',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T6-Q3" data-sg-correct="false">A. 冰水主機正在發電回饋給台電</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T6-Q3" data-sg-correct="true">B. 比流器（CT）方向裝反（箭頭未指向負載端）或電壓電流相序不一致</button>',
            '      <button type="button" class="sg-drill-btn" data-sg-drill="T6-Q3" data-sg-correct="false">C. 功率因數高於 95% 導致的正常現象</button>',
            '    </div>',
            '    <div class="sg-drill-fb" data-sg-feedback="T6-Q3" data-sg-msg="現場量測必考：比流器（CT）箭頭一定要指向負載端，且相序必須一致，裝反讀數就會變成負值！"></div>',
            '  </div>',
            '</div>'
          ].join('\n')
        }
      ]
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

  function activateTab(tabsEl, tabId) {
    var btns = tabsEl.querySelectorAll('[data-sg-tab-btn]');
    var panels = tabsEl.querySelectorAll('[data-sg-tab-panel]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('is-active', btns[i].getAttribute('data-sg-tab-btn') === tabId);
    }
    for (var k = 0; k < panels.length; k++) {
      panels[k].classList.toggle('is-open', panels[k].getAttribute('data-sg-tab-panel') === tabId);
    }
  }

  var NOTEBOOK_PROMPTS = {
    T1: {
      title: 'T1｜IPMVP 與 M&V 基礎架構',
      law: '《能源管理法》契約容量超過 800 kW 須設能管員與申報；115 年 5 月起每 10 年至少 1 次節能診斷並訂 5 年節能計畫；ESCO 補助門檻單一 100 kW／整合 500 kW、節能率 10% 以上、最高補助 40%、基準線 30 日／完工 45 日內繳報告。',
      formula: '反事實節能量 ＝ 基準線能耗 － 報告期能耗 ± 調整量（例行調整 ＋ 非例行調整 NRA）；減碳量 ＝ 節電度數 × 0.466 公斤二氧化碳當量／度 ÷ 1,000。',
      ask: '請用台灣高中生聽得懂的白話方式，針對 IPMVP 反事實基準線、ESPC 兩大合約差異、照明空調互動效應與台灣 800 kW / ESCO 補助規定，幫我出 3 題情境計算或陷阱辨析練習，並逐題拆解誘答點。'
    },
    T2: {
      title: 'T2｜四大量測驗證選項（Options A, B, C, D）詳解',
      law: 'Option A 關鍵參數實測＋約定值；Option B 全參數實測；Option C 全廠總表迴歸（節電率須大於等於 10%）；Option D 校準模擬（eQUEST / EnergyPlus）。',
      formula: 'Option A 抽樣基準數 n0 ＝（Z × CV ÷ e）的平方；有限母體修正 n ＝（N × n0）÷（N ＋ n0 － 1）；照明減熱互動紅利 ＝ 照明減熱 kW ÷ 空調 COP。',
      ask: '請幫我比較 Option A/B/C/D 的選用紅線與五大公用系統 SEU 對應選項，並出 3 題「業主想省錢硬用 Option C 或忘記 FPC」的考場防雷題給我練習。'
    },
    T3: {
      title: 'T3｜M&V 計畫書（M&V Plan）擬定實務',
      law: '基準期須涵蓋完整運作週期（常為 12 個月）；M&V 預算應低於年度節能收益 10%（實務 3%–10%）；嚴禁事後挑數據（Cherry-picking）；對照 ISO 50001 / ISO 50006（EnB、EnPI）/ ISO 50015。',
      formula: '合成不確定度（方和根 SRSS）＝ 根號（誤差1平方 ＋ 誤差2平方 ＋ 誤差3平方）。',
      ask: '請針對精確度（Precision）vs 準確度（Accuracy）、CT/PT 比例設定、獨立變數 vs 靜態因子、以及 ISO 50001/50006/50015 差異，出 3 題稽核與 QA/QC 實務追問。'
    },
    T4: {
      title: 'T4｜M&V 統計學與數學計算',
      law: 'ASHRAE Guideline 14 月度迴歸模型門檻：判定係數 R平方 ≥ 0.75、CV(RMSE) ≤ 15%（日/小時 ＜ 20%）、NMBE 在 ±5% 以內、|t| ≥ 2.0；90/10 抽樣基準數 n0 ＝ 68；FSU 節能不確定度比例 ≤ 50%。',
      formula: 'CV(RMSE) ＝（RMSE ÷ 基準期平均用電）× 100%；NMBE ＝ 誤差總和 ÷（樣本月數 × 基準期平均用電）× 100%；RSS ＝ 根號（A類平方 ＋ B類平方）。',
      ask: '請用「考卷平均分數與離散度」的白話邏輯，出 3 題涵蓋 CV(RMSE)、NMBE、90/10 FPC 抽樣與 CUSUM 累積和斜率判讀的計算題，帶我一步步驗算。'
    },
    T5: {
      title: 'T5｜關鍵議題與例外狀況處理',
      law: '嚴禁無物理證據刪除離群值（Cherry-picking）；缺失資料依保守性原則（基準期低估、報告期高估）；非例行調整（NRA）須區分新增負載（正向加回基準線）與空置拆除（負向扣減基準線）。',
      formula: '調整後基準線 ＝ 基準線模型預測值 ＋ 新增負載（正向） － 空置拆除（負向）；真實節電量 ＝ 調整後基準線 － 報告期實測用電。',
      ask: '請幫我設計 3 題容易搞混「NRA 正負號方向」與「數據缺失補值原則」的實務情境題，並指出最常見的算錯方向。'
    },
    T6: {
      title: 'T6｜案例演練與考前模擬（四大系統與實務）',
      law: '《再生能源發展條例》5,000 kW 用電大戶須負擔 10% 再生能源義務；T-REC 電證合一（1,000 度 ＝ 1 張）；《電業法》削峰填谷（時間電價）只能認列省電費，不可算成物理節電（kWh）或減碳；台電超約 10% 內 2 倍、逾 10% 3 倍罰款。',
      formula: '泵浦功率與轉速三次方成正比（80% 轉速 ➔ 0.512 倍功率，省電 48.8%）；COP ＝ 3.517 ÷（kW/RT）；空壓比功率 ＝ 總功率 kW ÷ 產氣量 CMM；功因 PF ＝ 實功 kW ÷ 視在功率 kVA。',
      ask: '請針對冰水低溫差 1.5°C RSS 誤差放大、泵浦三次方變頻、空壓降壓省電、三相電表 CT 反接，以及削峰填谷 vs 物理節電陷阱，出 3 題綜合應用題考我！'
    }
  };

  function showNbToast(msg) {
    if (typeof document === 'undefined') return;
    var old = document.getElementById('ipmvp-sg-nb-toast');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var el = document.createElement('div');
    el.id = 'ipmvp-sg-nb-toast';
    el.className = 'sg-nb-toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 4200);
  }

  function copyTextFallback(text) {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).catch(function () {
        return legacyCopy(text);
      });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    if (typeof document === 'undefined') return;
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  var SG_HELPERS = {
    openNotebook: function (topicId) {
      var key = String(topicId || 'T1').toUpperCase();
      var info = NOTEBOOK_PROMPTS[key] || NOTEBOOK_PROMPTS.T1;
      var payload = [
        '【IPMVP 深度學習筆記本串接】' + info.title,
        '',
        '📌 法規與核心門檻：',
        info.law,
        '',
        '🧮 核心公式（純中文算式）：',
        info.formula,
        '',
        '🤖 請 Gemini Notebook 協助深度追問：',
        info.ask
      ].join('\n');

      injectStyles();
      copyTextFallback(payload).then(function () {
        showNbToast('📓 已複製「' + info.title + '」重點與提問詞，正在開啟 Gemini NotebookLM...');
      });
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open('https://notebooklm.google.com', '_blank', 'noopener,noreferrer');
      }
      return payload;
    },

    bind: function (container) {
      if (!container) return;
      injectStyles();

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

        var nbBtn = target.closest('[data-sg-notebook]');
        if (nbBtn && container.contains(nbBtn)) {
          SG_HELPERS.openNotebook(nbBtn.getAttribute('data-sg-notebook'));
          return;
        }

        var presetBtn = target.closest('[data-sg-preset]');
        if (presetBtn && container.contains(presetBtn)) {
          var calcBox = presetBtn.closest('[data-sg-calc]');
          var spec = String(presetBtn.getAttribute('data-sg-preset') || '').split(':');
          if (calcBox && spec.length === 2) {
            var inputEl = calcBox.querySelector('[data-sg-in="' + spec[0] + '"]');
            if (inputEl) {
              inputEl.value = spec[1];
              runCalc(calcBox);
            }
          }
          return;
        }

        var stepBtn = target.closest('[data-sg-step-btn]');
        if (stepBtn && container.contains(stepBtn)) {
          var stepper = stepBtn.closest('[data-sg-stepper]');
          if (stepper) activateStep(stepper, stepBtn.getAttribute('data-sg-step-btn'));
          return;
        }

        var nextBtn = target.closest('[data-sg-step-next]');
        if (nextBtn && container.contains(nextBtn)) {
          var stepper2 = nextBtn.closest('[data-sg-stepper]');
          if (stepper2) activateStep(stepper2, nextBtn.getAttribute('data-sg-step-next'));
          return;
        }

        var tabBtn = target.closest('[data-sg-tab-btn]');
        if (tabBtn && container.contains(tabBtn)) {
          var tabsEl = tabBtn.closest('[data-sg-tabs]');
          if (tabsEl) activateTab(tabsEl, tabBtn.getAttribute('data-sg-tab-btn'));
          return;
        }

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

  global.IPMVP_STUDY_GUIDES = IPMVP_STUDY_GUIDES;
  global.SG_HELPERS = SG_HELPERS;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      IPMVP_STUDY_GUIDES: IPMVP_STUDY_GUIDES,
      SG_HELPERS: SG_HELPERS
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
