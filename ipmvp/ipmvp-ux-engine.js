/**
 * IPMVP 國際量測與驗證實戰平台 — Stage 2B UX & Learning Engine (Zero-Build Vanilla JS)
 * 嚴格遵守 netzero-ui-ux-optimizer 規範：
 * - 無外部 CDN、純零建置瀏覽器原生執行、零寫死 API Key
 * - XSS-Safe TextNode + DocumentFragment 語意標色
 * - 五大公用系統四核心模組 + 5 步計算拆解引擎 + 本地 What-If 變形題
 * - Options A/B/C/D 與基線調整三支柱條件矩陣 + 114–117 深度節能四格拆解卡
 * - 3 秒破題雷達 + 五大考官干擾陷阱 + 紅綠對比卡 + 間隔複習(1/3/7/21天、連對2次消警)
 * - 純淨 TTS 播放（無多餘前綴）+ 錯題自動語音介入
 * - IndexedDB 離線快取(IPMVPOfflineDB) + 3 秒逾時自動降級純離線 + GAS 聯集 LWW 同步
 */
(function (root) {
  'use strict';

  var ENGINE_VERSION = 'ipmvp-ux-2026.12.v1';
  var IDB_NAME = 'IPMVPOfflineDB';
  var IDB_VERSION = 1;
  var IDB_STORE = 'kv';
  var API_KEY_STORAGE = 'gemini_api_key';
  var API_KEY_IDLE_MS = 15 * 60 * 1000; // 15 minutes idle auto-lock
  var FETCH_TIMEOUT_MS = 3000;          // 3-second offline fallback
  var SR_INTERVALS_DAYS = [1, 3, 7, 21];

  var DEFAULT_EXAM_FALLBACK = {
    updated_at: '2026-12-31T08:00:00+08:00',
    offline_fallback: true,
    exam_schedule: [
      { name: '115年 iPAS 淨零碳規劃管理師（初／中級）第1梯次', exam_date: '2026-05-16', reg_deadline: '2026-04-10', source: '經濟部產發署 iPAS' },
      { name: '115年 IPMVP CMVP 國際量測驗證師認證梯次', exam_date: '2026-08-22', reg_deadline: '2026-07-20', source: 'EVO / 台灣綠基會' },
      { name: '115年 iPAS 淨零碳規劃管理師（中級）第2梯次', exam_date: '2026-11-14', reg_deadline: '2026-10-09', source: '經濟部產發署 iPAS' },
      { name: '116年 IPMVP 與深度節能驗證衝刺梯次', exam_date: '2027-05-15', reg_deadline: '2027-04-09', source: '經濟部能源署 / iPAS' }
    ],
    notices: [],
    flagged_question_tags: ['114年電力排碳係數', '114-117深度節能', '契約容量800kW']
  };

  var TRAP_TAGS = [
    '【法規張冠李戴】',
    '【單位與係數換算陷阱】',
    '【門檻邊界誤判】',
    '【否定詞與例外漏看】',
    '【基線調整條件誤用】'
  ];

  var ERROR_REASON_TAGS = ['看漏否定詞', '單位換算錯', '門檻混淆', '觀念陌生'];

  var SUB_TOPIC_ORDER = ['L1_Core', 'L1_Term', 'L2_Case', 'L2_Sys', 'L2_Sprint', 'L3_Math', 'L3_Base'];

  // ==================== 1. Pure Testable Helpers (Node + Browser Safe) ====================

  function safeJsonParse(str, fallback) {
    if (str === null || str === undefined || str === '') return fallback;
    if (typeof str === 'object') return str;
    try {
      var parsed = JSON.parse(String(str));
      return (parsed === null || parsed === undefined) ? fallback : parsed;
    } catch (e) {
      return fallback;
    }
  }

  /**
   * Boundary Audit 1: Safe parser for ../data/official_notices.json
   * Handles null, undefined, "", {}, [], invalid JSON, missing fields without crashing.
   */
  function parseOfficialNotices(raw, nowDate) {
    var now = nowDate instanceof Date ? nowDate : new Date();
    var data = safeJsonParse(raw, null);
    var schedule = [];
    var notices = [];
    var flaggedTags = DEFAULT_EXAM_FALLBACK.flagged_question_tags.slice();
    var updatedAt = DEFAULT_EXAM_FALLBACK.updated_at;
    var isFallback = false;

    if (data && typeof data === 'object' && !Array.isArray(data)) {
      if (Array.isArray(data.exam_schedule) && data.exam_schedule.length > 0) {
        schedule = data.exam_schedule.filter(function (x) { return x && typeof x.exam_date === 'string'; });
      }
      if (Array.isArray(data.notices)) {
        notices = data.notices.filter(function (n) { return n && typeof n === 'object'; });
      }
      if (Array.isArray(data.flagged_question_tags) && data.flagged_question_tags.length > 0) {
        flaggedTags = data.flagged_question_tags.map(String);
      }
      if (typeof data.updated_at === 'string' && data.updated_at.trim()) {
        updatedAt = data.updated_at.trim();
      }
    } else if (Array.isArray(data)) {
      notices = data.filter(function (n) { return n && typeof n === 'object'; });
    }

    if (schedule.length === 0) {
      schedule = DEFAULT_EXAM_FALLBACK.exam_schedule.slice();
      isFallback = true;
    }

    var nextExam = null;
    var minDiffDays = Infinity;
    var nowMid = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    for (var i = 0; i < schedule.length; i++) {
      var item = schedule[i];
      var d = Date.parse(item.exam_date);
      if (!isFinite(d)) continue;
      var diffDays = Math.ceil((d - nowMid) / 86400000);
      if (diffDays >= 0 && diffDays < minDiffDays) {
        minDiffDays = diffDays;
        nextExam = {
          name: item.name || 'IPMVP / iPAS 檢定考期',
          exam_date: item.exam_date,
          days_left: diffDays,
          source: item.source || '官方公告'
        };
      }
    }
    if (!nextExam) {
      var last = schedule[schedule.length - 1];
      nextExam = {
        name: (last && last.name) || '116年 IPMVP 與 iPAS 檢定考期',
        exam_date: (last && last.exam_date) || '2027-05-15',
        days_left: 135,
        source: (last && last.source) || '預設參考考期'
      };
      isFallback = true;
    }

    return {
      updated_at: updatedAt,
      is_fallback: isFallback,
      next_exam: nextExam,
      notices: notices,
      flagged_question_tags: flaggedTags
    };
  }

  /**
   * Boundary Audit 4: Pure 5-Step Calculation Engine State Machine
   * Mode 'practice': starts at step 1, unlocks progressively up to 5 with progress dots.
   * Mode 'wrong': expands all 5 steps immediately with 5 distinct color blocks.
   */
  function createCalcStepStateMachine(totalSteps, initialMode) {
    var total = Math.max(1, Number(totalSteps) || 5);
    var mode = (initialMode === 'wrong') ? 'wrong' : 'practice';
    return {
      totalSteps: total,
      mode: mode,
      unlockedStep: mode === 'wrong' ? total : 1
    };
  }

  function calcStepNext(state) {
    var s = Object.assign({}, state);
    if (s.unlockedStep < s.totalSteps) s.unlockedStep += 1;
    return s;
  }

  function calcStepExpandAll(state) {
    return Object.assign({}, state, { unlockedStep: state.totalSteps });
  }

  function calcStepReset(state) {
    return Object.assign({}, state, { mode: 'practice', unlockedStep: 1 });
  }

  function calcStepSetMode(state, mode) {
    if (mode === 'wrong') {
      return Object.assign({}, state, { mode: 'wrong', unlockedStep: state.totalSteps });
    }
    return Object.assign({}, state, { mode: 'practice', unlockedStep: 1 });
  }

  function formatStepDots(unlockedStep, totalSteps) {
    var total = Math.max(1, Number(totalSteps) || 5);
    var cur = Math.min(total, Math.max(0, Number(unlockedStep) || 0));
    var out = '';
    for (var i = 0; i < total; i++) {
      out += (i < cur) ? '●' : '○';
    }
    return out;
  }

  /**
   * Local Rule-Based What-If Number Variant Generator (ZERO API Calls)
   * Generates fresh numerical problems + 5-step verified derivations for all 5 utility systems.
   */
  function generateWhatIfVariant(systemKey, seed) {
    var s = (typeof seed === 'number' && isFinite(seed)) ? Math.abs(Math.floor(seed)) : Math.floor(Math.random() * 10000);
    function pick(arr, offset) {
      return arr[(s + (offset || 0)) % arr.length];
    }

    if (systemKey === 'chiller') {
      var rt = pick([200, 250, 300, 400, 500], 1);
      var oldKwRt = pick([0.85, 0.90, 0.95, 1.02], 2);
      var newKwRt = pick([0.58, 0.62, 0.65, 0.68], 3);
      var hrs = pick([2400, 3000, 3600, 4000], 4);
      var ef = 0.466; // 114年台灣電力排碳係數
      var deltaKw = Number(((oldKwRt - newKwRt) * rt).toFixed(2));
      var savedKwh = Math.round(deltaKw * hrs);
      var savedCo2 = Number(((savedKwh * ef) / 1000).toFixed(2));
      var newCop = Number((3.517 / newKwRt).toFixed(2));
      return {
        title: '冰水主機汰換高效率變頻磁浮機組（Option B 全系統邊界）',
        prompt: '某廠房平均冷房負載 ' + rt + ' RT，原定頻主機系統效率 ' + oldKwRt + ' kW/RT，汰換變頻磁浮主機並完成水力平衡後，實測全系統效率降至 ' + newKwRt + ' kW/RT（年運轉 ' + hrs + ' 小時，114 年電力排碳係數 0.466 kgCO₂e/度）。求年節電量、年減碳量與新系統 COP？',
        answerSummary: '年節電 ' + savedKwh.toLocaleString() + ' 度｜年減碳 ' + savedCo2 + ' 公噸 CO₂e｜新 COP ＝ ' + newCop,
        steps: [
          { label: 'Step 1: 已知參數', text: '平均負載 L ＝ ' + rt + ' RT；改善前效率 E₁ ＝ ' + oldKwRt + ' kW/RT；改善後全系統效率 E₂ ＝ ' + newKwRt + ' kW/RT；年運轉時數 H ＝ ' + hrs + ' 小時；電力排碳係數 EF ＝ 0.466 kgCO₂e/kWh。' },
          { label: 'Step 2: 公式代入', eq: 'ΔP = (E₁ − E₂) × RT；E_save = ΔP × H；COP = 3.517 / (kW/RT)；CO₂ = E_save × 0.466 / 1000', text: '先算每小時功率降幅 ΔP，再乘以年運轉時數 H，最後轉換為公噸 CO₂e 與 COP。' },
          { label: 'Step 3: 逐步拆解', eq: 'ΔP = (' + oldKwRt + ' − ' + newKwRt + ') × ' + rt + ' = ' + deltaKw + ' kW；E_save = ' + deltaKw + ' × ' + hrs + ' = ' + savedKwh.toLocaleString() + ' kWh/yr', text: '新系統 COP ＝ 3.517 ÷ ' + newKwRt + ' ＝ ' + newCop + '；年減碳量 ＝ ' + savedKwh.toLocaleString() + ' × 0.466 ÷ 1000 ＝ ' + savedCo2 + ' tCO₂e。' },
          { label: 'Step 4: 單位檢核', text: '(kW/RT) × RT ＝ kW；kW × h ＝ kWh（度）；kWh × (kgCO₂e/kWh) ÷ 1000 ＝ 公噸 CO₂e；COP 為無因次（1 RT ＝ 3.517 kW_th）。' },
          { label: 'Step 5: 易錯陷阱提醒', text: '【基線調整條件誤用】嚴禁只量主機單機 kW！冰水出水重設會讓冰水泵耗電上升，Option B 必須涵蓋「主機＋冰水泵＋冷卻水泵＋水塔」整組耗電，且溫差 ΔT 不得低於 2°C 以免 RSS 誤差超標。' }
        ],
        cloneQuiz: {
          q: '【變形驗算】若該 ' + rt + ' RT 冰水系統效率由 ' + oldKwRt + ' 改善至 ' + newKwRt + ' kW/RT（年運轉 ' + hrs + ' 小時），其年節電量最接近下列何者？',
          opts: [
            savedKwh.toLocaleString() + ' kWh（正確：含全系統邊界）',
            Math.round(savedKwh * 1.15).toLocaleString() + ' kWh（僅量主機未扣水泵增耗）',
            Math.round(savedKwh * 0.5).toLocaleString() + ' kWh（誤乘 0.5 熱能上限）',
            Math.round(deltaKw * 8760).toLocaleString() + ' kWh（誤用全年 8,760 小時滿載）'
          ],
          ans: 'A',
          radar: '關鍵字：kW/RT 差值 × RT × 實際運轉時數；邊界必含雙泵與水塔',
          basis: 'Option B 全系統邊界實測 ΔkW ＝ ' + deltaKw + ' kW，乘以年運轉 ' + hrs + ' 小時得 ' + savedKwh.toLocaleString() + ' kWh。'
        }
      };
    }

    if (systemKey === 'air') {
      var kw = pick([75, 110, 150, 200], 1);
      var pDrop = pick([1.0, 1.5, 2.0], 2);
      var pctPerBar = 7; // 每降壓 1 kg/cm² 約省電 7%
      var hrsAir = pick([4000, 5000, 6000, 7200], 3);
      var cmm = pick([12, 18, 25, 32], 4);
      var oldSp = Number((kw / cmm).toFixed(2));
      var savPct = Number((pDrop * pctPerBar).toFixed(1));
      var newKw = Number((kw * (1 - savPct / 100)).toFixed(2));
      var newSp = Number((newKw / cmm).toFixed(2));
      var savedKwhAir = Math.round((kw - newKw) * hrsAir);
      return {
        title: '空壓機抓漏降壓與比功率驗證（Option B 依用氣量調整）',
        prompt: '工廠空壓系統平均輸入功率 ' + kw + ' kW、實測總產氣量 ' + cmm + ' CMM（Nm³/min），年運轉 ' + hrsAir + ' 小時。經超音波抓漏並將吐氣壓力調降 ' + pDrop + ' kg/cm²（每降 1 kg/cm² 約省電 7%）。求改善前後比功率（kW/CMM）與年節電量？',
        answerSummary: '比功率由 ' + oldSp + ' 降至 ' + newSp + ' kW/CMM｜年節電 ' + savedKwhAir.toLocaleString() + ' 度',
        steps: [
          { label: 'Step 1: 已知參數', text: '原功率 P₁ ＝ ' + kw + ' kW；產氣量 Q ＝ ' + cmm + ' CMM；降壓幅度 ΔP ＝ ' + pDrop + ' kg/cm²；經驗省電率 7%/(kg/cm²)；年運轉時數 H ＝ ' + hrsAir + ' 小時。' },
          { label: 'Step 2: 公式代入', eq: 'SP₁ = P₁ / Q；節電率 = ΔP × 7%；P₂ = P₁ × (1 − 節電率)；E_save = (P₁ − P₂) × H', text: '先以比功率（Specific Power, kW/CMM）建立能源績效指標 EnPI，再計算降壓後功率與年節電量。' },
          { label: 'Step 3: 逐步拆解', eq: 'SP₁ = ' + kw + '/' + cmm + ' = ' + oldSp + ' kW/CMM；省電率 = ' + pDrop + ' × 7% = ' + savPct + '%；P₂ = ' + newKw + ' kW', text: '改善後比功率 SP₂ ＝ ' + newKw + ' ÷ ' + cmm + ' ＝ ' + newSp + ' kW/CMM；年節電量 ＝ (' + kw + ' − ' + newKw + ') × ' + hrsAir + ' ＝ ' + savedKwhAir.toLocaleString() + ' kWh/yr。' },
          { label: 'Step 4: 單位檢核', text: '比功率單位 kW/CMM（亦常換算為 kWh/Nm³ ＝ kW/CMM ÷ 60）；流量須經溫壓補償為標準狀態 Nm³/min。' },
          { label: 'Step 5: 易錯陷阱提醒', text: '【門檻邊界誤判】空壓機 M&V 邊界不得遺漏「乾燥機與後冷卻器」耗電！定頻機卸載空轉仍耗滿載 20%～35% 電力，且須先以停機壓力降法量測洩漏率。' }
        ],
        cloneQuiz: {
          q: '【變形驗算】平均功率 ' + kw + ' kW 之空壓機調降吐氣壓力 ' + pDrop + ' kg/cm²（年運轉 ' + hrsAir + ' 小時），推估年節電量最接近何者？',
          opts: [
            savedKwhAir.toLocaleString() + ' kWh',
            Math.round(savedKwhAir / 2).toLocaleString() + ' kWh（誤算為 3.5%/bar）',
            Math.round(kw * hrsAir * 0.35).toLocaleString() + ' kWh（誤套空載耗電比 35%）',
            Math.round(savedKwhAir * 1.6).toLocaleString() + ' kWh（未依用氣量例行調整）'
          ],
          ans: 'A',
          radar: '關鍵字：降壓 1 kg/cm² ≈ 省電 7% × 原功率 × 運轉時數',
          basis: '降壓 ' + pDrop + ' kg/cm² 省電 ' + savPct + '%，功率降至 ' + newKw + ' kW，年節電 ' + savedKwhAir.toLocaleString() + ' kWh。'
        }
      };
    }

    if (systemKey === 'boiler') {
      var fuelYr = pick([180000, 240000, 300000, 420000], 1); // m³ 天然氣/年
      var dropTemp = pick([40, 60, 80, 100], 2); // 排煙降溫 °C
      var effGainPct = Number((dropTemp / 20).toFixed(1)); // 每降 20°C 提效 1%
      var baseEff = pick([82, 84, 85], 3);
      var newEff = Number((baseEff + effGainPct).toFixed(1));
      var fuelSavePct = Number((1 - baseEff / newEff) * 100).toFixed(2);
      var savedFuel = Math.round(fuelYr * (1 - baseEff / newEff));
      var savedCo2Ng = Number(((savedFuel * 1.879) / 1000).toFixed(2)); // 天然氣排放係數 ~1.879 kgCO2e/m³
      return {
        title: '鍋爐加裝省煤器降排煙溫度與燃料轉換驗證（Option B 熱平衡）',
        prompt: '蒸汽鍋爐原熱效率 ' + baseEff + '%、年天然氣耗量 ' + fuelYr.toLocaleString() + ' m³。加裝省煤器回收煙氣廢熱，使排煙溫度降低 ' + dropTemp + '°C（每降 20°C 熱效率約提升 1%），且維持在酸露點以上。求改善後熱效率、年節省天然氣量與減碳量（天然氣係數 1.879 kgCO₂e/m³）？',
        answerSummary: '新效率 ' + newEff + '%｜年省天然氣 ' + savedFuel.toLocaleString() + ' m³（' + fuelSavePct + '%）｜年減碳 ' + savedCo2Ng + ' tCO₂e',
        steps: [
          { label: 'Step 1: 已知參數', text: '原鍋爐效率 η₁ ＝ ' + baseEff + '%；排煙降溫 ΔT_flue ＝ ' + dropTemp + '°C；原年用氣量 F₁ ＝ ' + fuelYr.toLocaleString() + ' m³；天然氣排放係數 ＝ 1.879 kgCO₂e/m³。' },
          { label: 'Step 2: 公式代入', eq: 'Δη = ΔT_flue / 20 × 1%；η₂ = η₁ + Δη；燃料節約率 = 1 − (η₁ / η₂)；ΔF = F₁ × (1 − η₁/η₂)', text: '注意！效率從 η₁ 提升至 η₂，燃料節約率是「1 − η₁/η₂」，不是直接用 Δη！' },
          { label: 'Step 3: 逐步拆解', eq: 'Δη = ' + dropTemp + '/20 = ' + effGainPct + '%；η₂ = ' + newEff + '%；ΔF = ' + fuelYr.toLocaleString() + ' × (1 − ' + baseEff + '/' + newEff + ') = ' + savedFuel.toLocaleString() + ' m³', text: '年減碳量 ＝ ' + savedFuel.toLocaleString() + ' × 1.879 ÷ 1000 ＝ ' + savedCo2Ng + ' 公噸 CO₂e。' },
          { label: 'Step 4: 單位檢核', text: 'm³ × (kgCO₂e/m³) ÷ 1000 ＝ tCO₂e；若換算能源管理法節電率，熱能節省折算上限不得逾目標之 50%。' },
          { label: 'Step 5: 易錯陷阱提醒', text: '【單位與係數換算陷阱】① 效率提升 3% 不等於省燃料 3%（分母為 η₂）；② 冷凝水回收進水溫度升高必須納入熱焓邊界；③ 蒸汽流量計必裝溫壓補償；④ 排煙不可低於酸露點防腐蝕。' }
        ],
        cloneQuiz: {
          q: '【變形驗算】鍋爐效率由 ' + baseEff + '% 提升至 ' + newEff + '%（原年耗氣 ' + fuelYr.toLocaleString() + ' m³），其真實燃料節約率與年節氣量為？',
          opts: [
            fuelSavePct + '%｜約 ' + savedFuel.toLocaleString() + ' m³（正確：1 − η₁/η₂）',
            effGainPct + '%｜約 ' + Math.round(fuelYr * effGainPct / 100).toLocaleString() + ' m³（誤直接乘 Δη）',
            (effGainPct * 2).toFixed(1) + '%｜約 ' + Math.round(fuelYr * effGainPct * 2 / 100).toLocaleString() + ' m³（高估兩倍）',
            '無法計算（鍋爐不適用 Option B）'
          ],
          ans: 'A',
          radar: '關鍵字：鍋爐省燃料率 ＝ 1 − (η₁ ÷ η₂)，非單純相減',
          basis: '由 ' + baseEff + '% 提升至 ' + newEff + '%，燃料節約率 ＝ 1 − ' + baseEff + '/' + newEff + ' ＝ ' + fuelSavePct + '%，年省 ' + savedFuel.toLocaleString() + ' m³。'
        }
      };
    }

    if (systemKey === 'pump') {
      var p1 = pick([40, 50, 75, 100], 1);
      var f2 = pick([42, 45, 48, 50], 2);
      var vfdEff = pick([96, 97, 98], 3);
      var hrsPump = pick([3000, 4000, 5000], 4);
      var ratio = f2 / 60;
      var idealP2 = p1 * Math.pow(ratio, 3);
      var actualP2 = Number((idealP2 / (vfdEff / 100)).toFixed(2));
      var deltaP = Number((p1 - actualP2).toFixed(2));
      var savedKwhPump = Math.round(deltaP * hrsPump);
      var savPctPump = Number(((deltaP / p1) * 100).toFixed(1));
      return {
        title: '變頻泵浦／風機流體相似定律三次方驗證（Option B 輸入側實測）',
        prompt: '純閉迴路摩擦阻力循環泵浦，原 60 Hz 滿載耗電 ' + p1 + ' kW。加裝變頻器（效率 ' + vfdEff + '%）並全開出口節流閥，降頻至 ' + f2 + ' Hz 運轉（年運轉 ' + hrsPump + ' 小時）。求變頻器輸入側理論功率、省電率與年節電量？',
        answerSummary: '新功率 ' + actualP2 + ' kW｜省電率 ' + savPctPump + '%｜年節電 ' + savedKwhPump.toLocaleString() + ' 度',
        steps: [
          { label: 'Step 1: 已知參數', text: '原功率 P₁ ＝ ' + p1 + ' kW；原頻率 f₁ ＝ 60 Hz；新頻率 f₂ ＝ ' + f2 + ' Hz；變頻器效率 η_VFD ＝ ' + vfdEff + '%；年運轉時數 H ＝ ' + hrsPump + ' 小時。' },
          { label: 'Step 2: 公式代入', eq: 'P₂_ideal = P₁ × (f₂ / f₁)³；P₂_in = P₂_ideal / η_VFD；E_save = (P₁ − P₂_in) × H', text: '依相似定律 Q ∝ N、H ∝ N²、P ∝ N³，並除以變頻器效率納入轉換損耗以符合保守原則。' },
          { label: 'Step 3: 逐步拆解', eq: '(f₂/60)³ = (' + f2 + '/60)³ = ' + Math.pow(ratio, 3).toFixed(4) + '；P₂_in = ' + p1 + ' × ' + Math.pow(ratio, 3).toFixed(4) + ' ÷ ' + (vfdEff / 100).toFixed(2) + ' = ' + actualP2 + ' kW', text: '每小時省電 ' + deltaP + ' kW（省電率 ' + savPctPump + '%），年節電量 ＝ ' + deltaP + ' × ' + hrsPump + ' ＝ ' + savedKwhPump.toLocaleString() + ' kWh/yr。' },
          { label: 'Step 4: 單位檢核', text: '頻率比無因次；kW ÷ (%) ＝ kW；kW × h ＝ kWh。電表必裝於變頻器「輸入端（Line Side）」採 True RMS 量測。' },
          { label: 'Step 5: 易錯陷阱提醒', text: '【否定詞與例外漏看】① 若屬高靜壓頭（Static Head）開迴路系統，不得直接套用三次方公式估算節電；② 嚴禁將一般鉤表夾在變頻器輸出端（PWM 波形）估算功率；③ 變頻後未全開原節流閥會大幅折損省電。' }
        ],
        cloneQuiz: {
          q: '【變形驗算】' + p1 + ' kW 閉迴路泵浦由 60 Hz 降頻至 ' + f2 + ' Hz（VFD 效率 ' + vfdEff + '%），其輸入側耗電功率最接近何者？',
          opts: [
            actualP2 + ' kW（正確：三次方並計入 VFD 效率）',
            (p1 * ratio).toFixed(2) + ' kW（誤用一次方流量比）',
            (p1 * ratio * ratio).toFixed(2) + ' kW（誤用二次方揚程比）',
            (idealP2 * (vfdEff / 100)).toFixed(2) + ' kW（誤乘而非除以 VFD 效率）'
          ],
          ans: 'A',
          radar: '關鍵字：功率三次方 (f₂/60)³ ÷ η_VFD，電表裝於輸入側',
          basis: 'P₂_in ＝ ' + p1 + ' × (' + f2 + '/60)³ ÷ ' + (vfdEff / 100).toFixed(2) + ' ＝ ' + actualP2 + ' kW。'
        }
      };
    }

    // lighting & HVAC interactive
    var fixtures = pick([200, 300, 400, 500], 1);
    var oldW = pick([40, 44, 48], 2);
    var newW = pick([16, 18, 20], 3);
    var hrsL = pick([2500, 3000, 3500], 4);
    var copHvac = pick([3.5, 4.0, 4.5], 2);
    var directKw = Number(((fixtures * (oldW - newW)) / 1000).toFixed(2));
    var directKwh = Math.round(directKw * hrsL);
    var coolBonusKwh = Math.round(directKwh / copHvac);
    var totalKwhL = directKwh + coolBonusKwh;
    return {
      title: '照明 LED 汰換與空調冷房互動效應（Option A 關鍵參數抽樣）',
      prompt: '空調辦公區共 ' + fixtures + ' 盞燈具（含安定器實測 ' + oldW + ' W 改為 LED ' + newW + ' W），合約約定年點燈 ' + hrsL + ' 小時，空間全年冷房系統平均 COP ＝ ' + copHvac + '。依 Option A 計算照明直接節電量與計入空調冷房互動效應後之總節電量？',
      answerSummary: '照明直接節電 ' + directKwh.toLocaleString() + ' 度｜互動加分 ' + coolBonusKwh.toLocaleString() + ' 度｜總節電 ' + totalKwhL.toLocaleString() + ' 度',
      steps: [
        { label: 'Step 1: 已知參數', text: '燈具數 N ＝ ' + fixtures + ' 盞；單盞功率差 ΔW ＝ ' + oldW + ' − ' + newW + ' ＝ ' + (oldW - newW) + ' W；約定年時數 H ＝ ' + hrsL + ' h；空調 COP ＝ ' + copHvac + '。' },
        { label: 'Step 2: 公式代入', eq: 'E_light = (N × ΔW / 1000) × H；E_HVAC_bonus = E_light / COP；E_total = E_light + E_HVAC_bonus', text: '照明發熱量減少同步減輕冷房顯熱負載（正向互動效應＝減少熱量 ÷ 空調 COP）。' },
        { label: 'Step 3: 逐步拆解', eq: 'ΔP = ' + directKw + ' kW；E_light = ' + directKwh.toLocaleString() + ' kWh；E_HVAC = ' + directKwh.toLocaleString() + ' ÷ ' + copHvac + ' = ' + coolBonusKwh.toLocaleString() + ' kWh', text: '含空調正向互動效應總節電量 ＝ ' + directKwh.toLocaleString() + ' ＋ ' + coolBonusKwh.toLocaleString() + ' ＝ ' + totalKwhL.toLocaleString() + ' kWh/yr。' },
        { label: 'Step 4: 單位檢核', text: 'W ÷ 1000 ＝ kW；kW × h ＝ kWh；抽樣台數採 90/10 法則 n₀ ＝ 68 搭配有限母體修正 FPC ＝ n₀N/(n₀＋N) 無條件進位。' },
        { label: 'Step 5: 易錯陷阱提醒', text: '【法規張冠李戴】① 改裝前後必測工作面照度（Lux），嚴防拔燈管假節能；② 一旦加裝人感／晝光調光控制，「時數」變為關鍵參數，不得約定，須改採 Option B 實測！' }
      ],
      cloneQuiz: {
        q: '【變形驗算】' + fixtures + ' 盞燈具各省 ' + (oldW - newW) + ' W（年 ' + hrsL + ' 小時，空調 COP＝' + copHvac + '），計入冷房正向互動效應後之總節電量最接近？',
        opts: [
          totalKwhL.toLocaleString() + ' kWh（照明直接＋冷房互動）',
          directKwh.toLocaleString() + ' kWh（漏算空調互動效應）',
          Math.round(directKwh - coolBonusKwh).toLocaleString() + ' kWh（正負號相反）',
          Math.round(directKwh * copHvac).toLocaleString() + ' kWh（誤乘 COP 而非除以 COP）'
        ],
        ans: 'A',
        radar: '關鍵字：冷房互動效應 ＝ 照明節電量 ÷ 空調 COP（正向加分）',
        basis: '照明直接節電 ' + directKwh.toLocaleString() + ' kWh，冷房少搬熱量額外省 ' + coolBonusKwh.toLocaleString() + ' kWh，合計 ' + totalKwhL.toLocaleString() + ' kWh。'
      }
    };
  }

  /**
   * Spaced Repetition Scheduler (1d -> 3d -> 7d -> 21d; 2 consecutive correct answers to clear red alert)
   */
  function scheduleSpacedRepetition(record, isCorrect, nowMs) {
    var now = (typeof nowMs === 'number' && isFinite(nowMs)) ? nowMs : Date.now();
    var rec = Object.assign({
      stage: 0,
      wrongCount: 0,
      consecutiveCorrect: 0,
      cleared: false,
      reasonTag: '',
      lastReviewedAt: now,
      nextReviewAt: now
    }, record || {});

    rec.lastReviewedAt = now;
    if (!isCorrect) {
      rec.wrongCount += 1;
      rec.consecutiveCorrect = 0;
      rec.cleared = false;
      rec.stage = 0;
      rec.nextReviewAt = now + SR_INTERVALS_DAYS[0] * 86400000;
    } else {
      rec.consecutiveCorrect += 1;
      if (rec.consecutiveCorrect >= 2) {
        rec.cleared = true;
        rec.stage = Math.min(SR_INTERVALS_DAYS.length - 1, rec.stage + 1);
        rec.nextReviewAt = now + SR_INTERVALS_DAYS[rec.stage] * 86400000;
      } else {
        rec.cleared = false;
        rec.stage = Math.min(SR_INTERVALS_DAYS.length - 1, rec.stage + 1);
        rec.nextReviewAt = now + SR_INTERVALS_DAYS[rec.stage] * 86400000;
      }
    }
    return rec;
  }

  function classifyDistractorTrap(text) {
    var t = String(text || '');
    if (/否定|不得|不含|禁止|例外|並非|不計入|不可/.test(t)) return TRAP_TAGS[3];
    if (/基線|例行|非例行|NRA|RA|擴建|空置|調整|靜態因子|互動/.test(t)) return TRAP_TAGS[4];
    if (/15%|5%|10%|50%|0\.75|800|門檻|紅線|抽樣|68|2\.0/.test(t)) return TRAP_TAGS[2];
    if (/單位|係數|0\.466|0\.495|kW\/RT|COP|三次方|CMM|熱焓|換算|÷|×/.test(t)) return TRAP_TAGS[1];
    return TRAP_TAGS[0];
  }

  function formatObsidianMarkdown(payload) {
    var p = payload || {};
    var nowIso = new Date().toISOString().slice(0, 10);
    var theme = p.theme || '04_IPMVP量測驗證與深度節能';
    var level = p.level || 'L3_實戰診斷卡';
    var title = p.title || 'IPMVP 錯題與考點診斷筆記';
    var unit = p.unit || 'IPMVP';
    var trap = p.trap || '【基線調整條件誤用】';
    var radar = p.radar || '先鎖定邊界與獨立變數，再檢核門檻數值';
    var wrongSide = p.wrongSide || '易混淆誤判或漏看否定詞';
    var rightSide = p.rightSide || '依 IPMVP Core Concepts 與 ASHRAE 14 門檻執行';
    var statute = p.statute || 'IPMVP Core Concepts / ASHRAE Guideline 14 / 能源管理法';
    return [
      '---',
      'title: "' + String(title).replace(/"/g, '\\"') + '"',
      'vault_theme: "' + theme + '"',
      'knowledge_level: "' + level + '"',
      'unit: "' + unit + '"',
      'trap_tag: "' + trap + '"',
      'statute_ref: "' + statute + '"',
      'updated_at: "' + nowIso + '"',
      'spaced_repetition: "1d -> 3d -> 7d -> 21d (2 consecutive correct to clear)"',
      'tags: [IPMVP, 深度節能, 錯題診斷, ' + unit + ']',
      '---',
      '',
      '# ' + title,
      '',
      '> [!tip] 3 秒破題關鍵雷達',
      '> ' + radar,
      '',
      '## 紅綠對比診斷',
      '- ❌ **考官陷阱（' + trap + '）**：' + wrongSide,
      '- ✅ **正確依據（' + statute + '）**：' + rightSide,
      '',
      '## 延伸檢核',
      p.extra || '- 檢查量測邊界是否含附屬設備互動效應、是否符合 114–117 深度節能及 ASHRAE 14 門檻。',
      ''
    ].join('\n');
  }

  /**
   * GAS Sync Merger: Union-Accumulate + Last-Write-Wins (LWW)
   */
  function mergeGasSyncProgress(localState, remoteState) {
    var l = localState || {};
    var r = remoteState || {};
    var readSet = {};
    (l.readUnits || []).concat(r.readUnits || []).forEach(function (u) { if (u) readSet[u] = true; });
    var srMerged = {};
    var allSrKeys = Object.keys(l.srPool || {}).concat(Object.keys(r.srPool || {}));
    allSrKeys.forEach(function (k) {
      var a = (l.srPool || {})[k];
      var b = (r.srPool || {})[k];
      if (!a) srMerged[k] = b;
      else if (!b) srMerged[k] = a;
      else srMerged[k] = ((a.lastReviewedAt || 0) >= (b.lastReviewedAt || 0)) ? a : b;
    });
    var statsMerged = {};
    var allStatKeys = Object.keys(l.wrongStats || {}).concat(Object.keys(r.wrongStats || {}));
    allStatKeys.forEach(function (k) {
      var a = (l.wrongStats || {})[k];
      var b = (r.wrongStats || {})[k];
      if (!a) statsMerged[k] = b;
      else if (!b) statsMerged[k] = a;
      else {
        statsMerged[k] = {
          unit: a.unit || b.unit,
          attempts: Math.max(a.attempts || 0, b.attempts || 0),
          wrongs: Math.max(a.wrongs || 0, b.wrongs || 0)
        };
      }
    });
    return {
      updatedAt: Math.max(l.updatedAt || 0, r.updatedAt || 0, Date.now()),
      readUnits: Object.keys(readSet),
      srPool: srMerged,
      wrongStats: statsMerged
    };
  }

  var api = {
    ENGINE_VERSION: ENGINE_VERSION,
    TRAP_TAGS: TRAP_TAGS,
    SR_INTERVALS_DAYS: SR_INTERVALS_DAYS,
    parseOfficialNotices: parseOfficialNotices,
    createCalcStepStateMachine: createCalcStepStateMachine,
    calcStepNext: calcStepNext,
    calcStepExpandAll: calcStepExpandAll,
    calcStepReset: calcStepReset,
    calcStepSetMode: calcStepSetMode,
    formatStepDots: formatStepDots,
    generateWhatIfVariant: generateWhatIfVariant,
    scheduleSpacedRepetition: scheduleSpacedRepetition,
    classifyDistractorTrap: classifyDistractorTrap,
    formatObsidianMarkdown: formatObsidianMarkdown,
    mergeGasSyncProgress: mergeGasSyncProgress
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  window.IPMVP_UX = api;

  // ==================== 2. Static Structured Content Data ====================

  var CONDITION_MATRIX_DATA = [
    {
      id: 'opt-a',
      badge: 'Option A',
      color: '#1D4ED8',
      title: '隔離改造：關鍵參數量測（Retrofit Isolation: Key Parameter Measurement）',
      boundary: '鎖定「單一改裝設備或迴路」隔離邊界（如照明分電盤、定速馬達）；若具跨系統顯熱互動（如空調區 LED），須在計畫書明確計入互動係數。',
      params: '【實測】影響節電最大之關鍵參數（如照明實功 kW，採 90/10 抽樣 n₀=68＋FPC，功率表 ±1%）；【推估／約定】非關鍵參數（如固定排程點燈時數 Hr），嚴禁隨意估算關鍵參數。',
      redline: '例行調整：通常較少；非例行調整(NRA)：空間用途變更或照度標準變動。紅線：改裝前後必測工作面照度(Lux)防偷工減料；一旦裝設人感／晝光調光，運轉時數即轉為關鍵參數，不得採 Option A！',
      statuteId: 'stat-ipmvp-opt',
      calcTarget: 'lighting',
      fullText: '依據 IPMVP Core Concepts 第 4 章：Option A 適用於負載與運轉排程高度穩定之單一 ECM。約定值（Stipulated Value）必須具備可查驗之工程依據（如設計規範、歷史紀錄或短期量測），且其誤差對總節能量之不確定度影響須維持在可接受門檻內。'
    },
    {
      id: 'opt-b',
      badge: 'Option B',
      color: '#047857',
      title: '隔離改造：全參數量測（Retrofit Isolation: All Parameter Measurement）',
      boundary: '鎖定「完整公用設備子系統」隔離邊界（如冰水主機＋冰水泵＋冷卻水泵＋水塔；空壓機＋乾燥機；變頻泵浦輸入側），禁止拆散附屬設備製造假節能。',
      params: '【全參數實測】短期或長期連續量測所有關鍵與次要變數（True RMS 電表 ±0.5%、流量計 ±1–2%、配對 RTD ±0.1°C、壓力／露點計），零隨意約定值。',
      redline: '例行調整(±RA)：依冷房負載 RT、外氣濕球、產氣量 CMM 或產量迴歸校正；非例行調整(±NRA)：設備容量擴充或管網改道。紅線：低溫差 ΔT < 2°C 易致 RSS 誤差飆升；變頻電表必夾輸入端(Line Side)。',
      statuteId: 'stat-ashrae14',
      calcTarget: 'chiller',
      fullText: 'Option B 為工廠五大公用系統（冰水、空壓、鍋爐、泵浦、變頻風機）之黃金標準。當設備負載隨製程或氣候劇烈變動，或佔全廠總用電比例低於 10% 導致總表雜訊過大時，必須採用 Option B。'
    },
    {
      id: 'opt-c',
      badge: 'Option C',
      color: '#7C3AED',
      title: '全設施量測（Whole Facility Utility Meter）',
      boundary: '鎖定「整棟建築或全廠區主電表／總燃氣表」邊界，自動捕捉多項 ECM 並存時的跨系統互動效應（空調＋照明＋圍殼同時改造）。',
      params: '【實測】至少 12 個月台電／燃氣總表帳單（或 15 分鐘 AMI 智慧電表）＋ 連續獨立變數（外氣 CDD/HDD、全廠產量公噸、進駐率）。',
      redline: '硬門檻：預期全廠節電率須 ≥ 10%（低於 10% 禁止硬套 Option C！）；月度迴歸須過 ASHRAE 14：CV(RMSE) ≤ 15%、NMBE ≤ ±5%、R² ≥ 0.75、|t| ≥ 2.0、FSU < 50%；報告期自變數須落於基準期 90%–110% 區間。',
      statuteId: 'stat-ashrae14',
      calcTarget: 'chiller',
      fullText: 'Option C 須持續追蹤全廠靜態因子清冊（樓地板面積、班次、新設產線、機房擴建）。任何靜態因子異動皆須立即觸發非例行調整（NRA），否則總表差額將嚴重失真。'
    },
    {
      id: 'opt-d',
      badge: 'Option D',
      color: '#B45309',
      title: '校準模擬（Calibrated Simulation）',
      boundary: '適用於「新建建築／廠房無歷史基準線」或「深度全棟改建無法取得分項實測」情境，以 EnergyPlus／eQUEST 建立全設施物理熱能模擬模型。',
      params: '【實測校準】模型絕不可直接套用設計參數交差，必須以至少 12 個月實測帳單或逐時監測數據反覆校準（Calibration）至符合誤差紅線。',
      redline: '月度校準紅線：CV(RMSE) ≤ 15%、NMBE ≤ ±5%；逐時校準紅線：CV(RMSE) ≤ 30%、NMBE ≤ ±10%。未經實測校準之電腦模擬報告屬於無效 M&V，不得認列補助或 ESCO 分潤！',
      statuteId: 'stat-iso50015',
      calcTarget: 'boiler',
      fullText: 'Option D 建置與校準成本最高，須由具豐富物理建模經驗之 M&V 專業人員操作，並於計畫書完整揭露氣象檔（TMY3）、排程假設與校準殘差表。'
    },
    {
      id: 'adj-ra-nra',
      badge: '雙重調整 ±RA / ±NRA',
      color: '#DC2626',
      title: '例行調整（±RA）vs. 非例行調整（±NRA）觸發紅線矩陣',
      boundary: '公式鎖定：避免能耗 ＝ 基準期能耗 ± 例行調整(RA) ± 非例行調整(NRA) − 報告期實測能耗。兩者職責嚴格分離，禁止混算！',
      params: '【例行調整 ±RA】處理天天變動之獨立變數（氣溫 CDD/HDD、產量公噸、住房率），由迴歸模型自動運算；【非例行調整 ±NRA】處理原本假設固定之靜態因子突變（擴建、退租空置、班次變更、新增伺服器機房）。',
      redline: '正負號生死紅線：報告期「新增負載（如新增機台／擴建）」→ 基準線加回或自報告期扣除（加回節電）；報告期「空置／拆除／停產」→ 必須自節電量扣減，不得把停產少用的電當作節能功勞！',
      statuteId: 'stat-deep-energy',
      calcTarget: 'pump',
      fullText: '依據 IPMVP Core Concepts 與能源管理法深度節能查核原則：所有 NRA 計算皆須留存獨立工程佐證（設備銘牌、運轉紀錄、電表分測數據與簽核紀錄），並納入 M&V 報告附錄備查 6 年。'
    }
  ];

  var STATUTORY_FOUR_PART_CARDS = [
    {
      id: 'stat-deep-energy',
      source: '能源管理法 ＆ 114–117 年深度節能推動計畫',
      target: '契約容量逾 800 kW 能源大用戶；企業法人合併契約容量逾 10,000 kW（1 萬瓩）者適用高階年均節電率 1.5% 目標（一般大用戶 1%），114 年電力排碳係數 0.466 kgCO₂e/度。',
      duty: '每年 1 月底前完成年度節電計畫與執行成效申報；熱能節省折算節電量上限不得超過法定目標之 50%；原始量測與憑證至少保存 6 年。',
      penalty: '未達法定節電率且未提具體改善計畫，或以「削峰填谷／拔燈管降照度／停產空置」虛報物理節電量者，除撤銷深度節能補助款外，依能源管理法處新台幣 2 萬～10 萬元罰鍰並按次連續處罰！',
      calcTarget: 'chiller',
      fullText: '114–117 年深度節能規範強調「實質物理節電」，單純移轉尖離峰用電（僅省電費但總度數不減）不得計入法定節電率。ESCO 專案申請補助與綠色金融融資時，須於施工前完成 IPMVP 14 項要素 M&V 計畫書簽署。'
    },
    {
      id: 'stat-ashrae14',
      source: 'ASHRAE Guideline 14 ＆ IPMVP 不確定度規範',
      target: 'Option C 全設施迴歸模型與 Option D 校準模擬：月資料 CV(RMSE) ≤ 15%、樣本外 NMBE ≤ ±5%、R² ≥ 0.75；逐時資料 CV(RMSE) ≤ 30%、NMBE ≤ ±10%；自變數 |t| ≥ 2.0；FSU < 50%（68% 信賴水準）。',
      duty: '基準期須涵蓋完整運轉週期（通常 12 個月）；報告期自變數不得超出基準期極值 90%–110% 範圍；抽樣依 90/10 法則（n₀ ＝ 68 搭配有限母體修正 FPC 無條件進位）。',
      penalty: '任一指標超標（例如正負殘差抵銷使 NMBE 接近 0% 但 CV(RMSE) > 15%），該基準線模型即遭第三方查驗機構退件（CAR 不符合事項），不得認列節能量與減碳額度！',
      calcTarget: 'pump',
      fullText: 'ASHRAE 14 特別提醒不可單憑 R² ≥ 0.75 或 NMBE ≈ 0% 就判定模型合格，必須同步檢核 CV(RMSE) 與殘差序列自相關（Autocorrelation），必要時採有效樣本數 n\' 修正不確定度。'
    },
    {
      id: 'stat-iso50015',
      source: 'ISO 50015:2014 ＆ ISO 50001:2018 能源績效量測與驗證',
      target: '適用導入 EnMS 之製造業與建築設施；強制識別佔全廠能耗 ≥ 80% 之重大能源使用設備（SEU），並對接 IPMVP 六大原則（準、完、保、一、相、透）。',
      duty: '施工前須定案 M&V 計畫書（涵蓋 13/14 項強制要件與儀表校正追溯 ISO/IEC 17025），儀表須定期校準並建立 EnB（能源基線）與正規化 EnPI（能源績效指標）。',
      penalty: '嚴禁事後挑選有利區間（Cherry-picking）或未校正儀表即出具報告；通過 ISO 50001 驗證不得豁免《能源管理法》法定申報與查核義務！',
      calcTarget: 'boiler',
      fullText: 'ISO 50015 提供憲法級 M&V 原則框架，IPMVP 則提供 A/B/C/D 四大實作選項手冊，兩者結合可將工程節電量轉化為銀行可融資（Bankable）且抗漂綠之 ESG 減碳資產。'
    }
  ];

  var FIVE_UTILITIES_DATA = {
    chiller: {
      key: 'chiller',
      name: '① 冰水主機系統（Chiller & HVAC）',
      acronyms: ['[IPMVP]', '[ECM]', '[COP/kW/RT]', '[RA]', '[NRA]', '[CV(RMSE)]', '[RTD]'],
      conceptSummary: '冰水主機是工廠與商辦最大單一耗電設備（常佔全廠 30%–50%）。M&V 核心在於以「全系統邊界」同步掌握冷凍能力（RT）與總耗電（kW），並以平均效率 kW/RT 或 COP 搭配外氣濕球溫度建立基準線。',
      contrastWrong: '❌ 僅在主機盤夾電流估算功率、忽略冰水泵與冷卻水塔增耗；或放任低溫差 ΔT < 2°C 仍宣稱熱量計精準。',
      contrastRight: '✅ 採 Option B 全系統邊界（主機＋雙泵＋水塔）True RMS 實功量測＋配對 RTD（±0.1°C）＋超音波流量計（10D/5D），同步監測室內溫濕度 IEQ。',
      statute: {
        source: 'IPMVP Core Concepts（Option B）＆ 能源管理法空調能效規範',
        target: '冰水主機群組屬廠內核心 SEU，磁浮／變頻改造常見效率目標 ≤ 0.65 kW/RT；冰水熱量計合成不確定度 u_rel(Q) 建議 < 5%，配對 RTD 溫差精度 ≤ ±0.1°C。',
        duty: '量測邊界須包含主機、冰水泵、冷卻水泵與冷卻水塔；流量計上游至少保留 10D、下游 5D 滿管直管段；15 分鐘內同步取樣。',
        penalty: '若執行「冰水出水溫度重設」僅量主機單機、未扣除冰水泵暴衝耗電或導致室內相對濕度超標（犧牲 IEQ），驗證報告將直接遭退件不予認列！'
      },
      scenario: {
        story: '【半導體封測廠冰水系統改造情境】某 24 小時運轉廠區共有 2 台 400 RT 舊式離心冰水主機（原系統效率 0.92 kW/RT），規劃汰換為變頻磁浮主機並導入「冰水出水溫度重設（7°C ➔ 9°C）」。該冰水系統佔全廠總用電僅 7.5%，報告期適逢無塵室擴建新增 15 RT 製程發熱負載。',
        questions: [
          {
            stage: '子題 1｜量測邊界與 Option 選型',
            q: '針對本廠冰水改造案（佔全廠總電僅 7.5%，且含出水溫度重設控制），最合規的 IPMVP 選項與量測邊界設計為何？',
            opts: [
              '採 Option B，邊界須涵蓋「冰水主機＋冰水泵＋冷卻水泵＋冷卻水塔」全系統實功 kW、冰水流量、配對 RTD 進出水溫差與室內溫濕度 IEQ',
              '採 Option C 全廠台電總表迴歸，即可最省成本捕捉所有互動效應',
              '採 Option A 僅於主機電源側點測滿載電流，運轉時數以合約約定 8,760 小時',
              '採 Option B 但僅量測冰水主機本體耗電，以突顯主機 COP 提升成果'
            ],
            ans: 'A',
            radar: '佔全廠 7.5% < 10% 禁選 C；出水重設必用 Option B 全系統邊界',
            wrongBasis: '全廠占比低於 10% 若用 Option C 會被製程雜訊淹沒；僅量主機則會漏掉冰水泵三次方增耗與除濕不足陷阱。',
            rightBasis: 'IPMVP Option B 隔離改造全參數量測，完整納入主機與附屬泵塔互動效應，並以 IEQ 溫濕度把關服務品質。',
            statuteId: 'stat-ipmvp-opt'
          },
          {
            stage: '子題 2｜基準線調整與節能量計算',
            q: '承上題，報告期無塵室擴建新增 15 RT 固定製程熱負載，屬於何種調整？且對基準線應如何處理？',
            opts: [
              '屬非例行調整（NRA）；因報告期新增靜態負載，應將對應增加之合理耗電「加回調整後基準線」（或自報告期實測扣除）以還原真實節電',
              '屬例行調整（RA）；直接放進外氣濕球溫度迴歸即可自動修正',
              '屬非例行調整（NRA）；應從節電量中扣減該新增負載耗電',
              '不需任何調整，直接以去年主機電表減今年主機電表即可'
            ],
            ans: 'A',
            radar: '廠房擴建＝靜態因子突變＝NRA；新增負載加回基準線',
            wrongBasis: '混淆 RA 與 NRA，或把新增負載的正負號搞反（空置減產才扣節電，新增擴建要加回節電）。',
            rightBasis: 'IPMVP 雙重調整鐵律：擴建屬靜態因子異動須執行 +NRA，避免擴建多耗的電錯誤吃掉節能績效。',
            statuteId: 'stat-deep-energy'
          },
          {
            stage: '子題 3｜申報與不確定度查驗門檻判斷',
            q: '夜間低載時冰水進出水溫差 ΔT 降至 1.2°C，配對 RTD 溫差誤差 ±0.10°C、流量計誤差 ±1.5%，請問此時熱量合成不確定度 u_rel(Q) 與查驗判定為何？',
            opts: [
              'u_rel(Q) ≈ ±8.47%（超過 5% 警訊紅線），屬低溫差誤差放大，須檢修旁通閥或升級高精度配對 RTD 並於報告揭露不確定度',
              'u_rel(Q) ≈ ±1.60%（合格），因流量計精度已達 ±1.5%',
              '溫差誤差可與流量誤差正負抵銷，故合成誤差為 0%',
              '只要月度 NMBE ≤ ±5%，即可完全忽略感測器量測不確定度'
            ],
            ans: 'A',
            radar: 'RSS 誤差傳播：√(1.5² + (0.10/1.2×100)²) ＝ 8.47% 遠超 5%',
            wrongBasis: '誤把絕對溫差誤差 0.10°C 直接當作 0.10% 相對誤差，忽略低 ΔT 當分母造成的劇烈放大。',
            rightBasis: '溫差相對誤差 ＝ 0.10/1.2 ＝ 8.33%，與流量誤差 1.5% 採方和根合成得 ±8.47%，觸發低溫差警訊！',
            statuteId: 'stat-ashrae14'
          }
        ]
      }
    },
    air: {
      key: 'air',
      name: '② 空壓機系統（Air Compressor）',
      acronyms: ['[IPMVP]', '[ECM]', '[kW/CMM]', '[RA]', '[NRA]', '[NMBE]', '[VFD]'],
      conceptSummary: '壓縮空氣是工廠最昂貴的二次能源（效率常低於 15%）。核心指標為比功率（kW/CMM 或 kWh/Nm³），節能三大槓桿為「超音波抓漏 → 降壓（每降 1 kg/cm² 省 6%–7%）→ 高低壓分離與永磁變頻群控」。',
      contrastWrong: '❌ 只看空壓機銘牌馬力換算節電、漏測乾燥機耗電，或未以停機壓力降法實測洩漏率即宣稱抓漏成效。',
      contrastRight: '✅ 採 Option B 連續實測空壓機＋乾燥機實功 kW（取樣 ≤ 1 分鐘捕捉加卸載）與標準流量 Nm³/min，並監測壓力露點維持製程品質。',
      statute: {
        source: 'IPMVP Option B ＆ 114–117 深度節能空壓診斷準則',
        target: '高頻取樣 ≤ 1 分鐘捕捉定頻卸載空轉（仍耗滿載 20%–35% 電力）；流量計精度 ±1.5%–2% 且須換算標準狀態 Nm³/min；壓力露點精度 ±2°C。',
        duty: '量測邊界須整合空壓機、後冷卻器與冷凍／吸附式乾燥機；以總用氣量（Nm³）作為例行調整自變數建立基準線比功率曲線。',
        penalty: '若降低乾燥機再生能耗卻未監控壓力露點導致管路積水損壞製程設備，或僅降壓未依產線實際用氣量正規化，將不符 IPMVP 一致性原則！'
      },
      scenario: {
        story: '【金屬加工廠空壓系統改造情境】某廠原配置 2 台 110 kW 定頻螺旋空壓機，長期在 8.0 kg/cm² 運轉且夜間洩漏嚴重。經導入 1 台永磁變頻主機、修復 18 處洩漏點並將系統壓力降至 6.5 kg/cm²，同時乾燥機切換為露點控制再生模式。報告期因接獲急單，產線用氣量較基準期增加 22%。',
        questions: [
          {
            stage: '子題 1｜量測邊界與 Option 選型',
            q: '本空壓改造同時涉及變頻主機、抓漏降壓與乾燥機露點控制，應採用何種 IPMVP 選項與必測參數組合？',
            opts: [
              'Option B：連續量測「空壓機＋乾燥機」總實功 kW（≤ 1 分鐘取樣）、總管標準流量 Nm³/min、吐氣壓力與壓力露點',
              'Option A：點測一次滿載功率，其餘以年運轉 6,000 小時約定',
              'Option D：免裝流量計，直接以軟體模擬壓縮機排氣量',
              'Option B：僅量空壓機主馬達電流，不需量測總管用氣量與露點'
            ],
            ans: 'A',
            radar: '動態加卸載＋用氣量波動＝Option B 全測 kW＋Nm³＋露點',
            wrongBasis: '空壓負載劇烈變動不得採 Option A 約定；不量流量就無法隨用氣量調整基準線；不測露點無法確保乾燥品質。',
            rightBasis: 'Option B 全參數連續量測完整涵蓋主機與乾燥機邊界，以 Nm³ 建立比能耗（kWh/Nm³）基準線。',
            statuteId: 'stat-ipmvp-opt'
          },
          {
            stage: '子題 2｜基準線調整與節能量計算',
            q: '報告期因訂單增加導致用氣量上升 22%，電表實測總度數反而比去年高 5%，IPMVP 應如何判定？',
            opts: [
              '將報告期高用氣量代入基準線迴歸（+RA 例行調整），算得調整後基準線大幅高於實測電量，仍可核定真實正節能量',
              '因今年電表度數高於去年，直接判定本次改造失敗、節能量為負值',
              '把訂單增加列為非例行調整（NRA），人工扣除 22% 電費',
              '剔除訂單高峰月份，只挑淡季月份計算節電率'
            ],
            ans: 'A',
            radar: '產量／用氣量變動＝例行調整 RA；禁事後挑數據',
            wrongBasis: '直接比較未調整前後電表（違背反事實定義）或事後挑數據（Cherry-picking 違背透明與完整性原則）。',
            rightBasis: '用氣量屬天天波動的獨立變數，透過例行調整（RA）即可在增產情境下公正呈現真實比功率下降與節電成果。',
            statuteId: 'stat-deep-energy'
          },
          {
            stage: '子題 3｜申報與不確定度查驗門檻判斷',
            q: '查驗人員審查本案空壓迴歸模型時，發現該月度模型 R² ＝ 0.88、NMBE ＝ +1.2%、但 CV(RMSE) ＝ 18.4%，請問應如何判定？',
            opts: [
              '不合格（FAIL）！因月度 CV(RMSE) 超過 ASHRAE 14 之 15% 紅線，須檢查是否遺漏洩漏異常或改用高頻分群建模',
              '合格（PASS），因 R² > 0.75 且 NMBE 在 ±5% 以內，兩項過關即可',
              '合格（PASS），因空壓系統可放寬套用逐時 30% 門檻',
              '合格（PASS），將 18.4% 四捨五入計為 15% 即可結案'
            ],
            ans: 'A',
            radar: '月度 CV(RMSE) ≤ 15% 為硬紅線，不得因 R²/NMBE 合格而放水',
            wrongBasis: '門檻邊界誤判！ASHRAE 14 月度模型必須同時通過 CV(RMSE) ≤ 15% 與 NMBE ≤ ±5%，缺一不可。',
            rightBasis: '月資料 CV(RMSE) 18.4% > 15% 屬模型離散度過高，須補強獨立變數或檢查系統異常後重行檢定。',
            statuteId: 'stat-ashrae14'
          }
        ]
      }
    },
    boiler: {
      key: 'boiler',
      name: '③ 鍋爐與蒸氣系統（Boiler & Steam）',
      acronyms: ['[IPMVP]', '[ECM]', '[ISO 50015]', '[RA]', '[NRA]', '[LHV]', '[CO₂e]'],
      conceptSummary: '鍋爐節能橫跨燃料熱值（低位熱值 LHV）、燃燒過剩空氣率（天然氣目標含氧 O₂ 2%–3%）、省煤器降排煙溫度（每降 20°C 效率升 1%，不得低於酸露點）及 90°C 凝結水回收熱焓邊界。',
      contrastWrong: '❌ 僅測蒸汽流量未加溫壓補償、誤把效率提升 2% 當成省燃料 2%，或將熱能折算節電超過能源管理法 50% 上限。',
      contrastRight: '✅ 採 Option B 能量平衡（直接法測燃料與溫壓補償蒸汽流量＋凝結水進水熱焓；間接法以氧化鋯 O₂ 與排煙溫度驗證），熱值須依 ISO/IEC 17025 檢驗。',
      statute: {
        source: '能源管理法熱能認列規範 ＆ ISO/IEC 17025 熱值查驗',
        target: '熱能節約量折算申報法定節電率時，上限不得逾目標之 50%；蒸汽渦流流量計須含溫壓補償（±1.5%）；燃料低位熱值須具 ISO/IEC 17025 佐證。',
        duty: '建立鍋爐熱平衡邊界時必納入補給水與凝結水回收溫度（熱焓增量）；燃料由重油轉天然氣時須依環境部公告熱值與排碳係數計算減碳量。',
        penalty: '若無溫壓補償或漏計凝結水熱焓，將導致熱效率虛增遭第三方查驗開立 CAR；超額認列熱能折算逾 50% 部分不予採計！'
      },
      scenario: {
        story: '【食品加工廠鍋爐燃燒優化與燃料轉換情境】某廠將舊式重油鍋爐（熱效率 82%）改造為天然氣低氮燃燒機並加裝省煤器與凝結水回收系統，實測排煙溫度下降 80°C、熱效率提升至 86%，且凝結水回收溫度由 30°C 升至 85°C。該廠欲將熱能節約量申報計入年度法定節電績效並對接 ESG 範疇一減碳。',
        questions: [
          {
            stage: '子題 1｜量測邊界與 Option 選型',
            q: '針對本鍋爐改造與凝結水回收案，能量平衡量測邊界與關鍵儀表配置何者正確？',
            opts: [
              '採 Option B，納入燃料流量表、含溫壓補償之蒸汽流量計、凝結水／補給水溫度計及煙氣 O₂／排煙溫度分析儀',
              '採 Option A，只看鍋爐原廠型錄效率 86% 減 82% 推估省氣量',
              '採 Option B，但只量蒸汽壓力與管徑，免裝溫度壓力補償',
              '採 Option C，直接看全廠台電總電表變化推算天然氣節省量'
            ],
            ans: 'A',
            radar: '鍋爐 Option B 必備：溫壓補償蒸汽表＋凝結水溫度＋燃料表＋煙氣分析',
            wrongBasis: '蒸汽密度隨溫壓劇烈變動，無溫壓補償將嚴重失真；且燃氣節省不會反映在台電總電表。',
            rightBasis: '完整熱平衡邊界涵蓋輸入燃料熱值、進水熱焓（含凝結水回收）與輸出蒸汽熱焓，確保直接法與間接法相互勾稽。',
            statuteId: 'stat-iso50015'
          },
          {
            stage: '子題 2｜基準線調整與節能量計算',
            q: '該鍋爐熱效率由 82% 提升至 86%（相同產汽熱負載下），其燃料節約率應如何正確計算？',
            opts: [
              '1 − (82% ÷ 86%) ＝ 4.65%（以改善後效率為分母計算相對省燃料比）',
              '86% − 82% ＝ 4.00%（直接兩效率相減）',
              '(86% − 82%) ÷ 82% ＝ 4.88%（誤以改善前效率為分母）',
              '80°C ÷ 10 ＝ 8.00%'
            ],
            ans: 'A',
            radar: '燃料節約率公式＝ 1 − (η₁ / η₂) ＝ 4.65%',
            wrongBasis: '單位與係數換算陷阱！固定產汽量 Q 下，F₂/F₁ ＝ η₁/η₂，故節約率必為 1 − η₁/η₂。',
            rightBasis: '由能量守恆 Q ＝ F₁η₁ ＝ F₂η₂ 推得 (F₁ − F₂)/F₁ ＝ 1 − 82/86 ＝ 4.65%。',
            statuteId: 'stat-iso50015'
          },
          {
            stage: '子題 3｜申報與不確定度查驗門檻判斷',
            q: '該廠為契約容量 1,200 kW 能源大用戶，擬將本次鍋爐熱能節省全數折算用來抵充「100% 年度法定節電率目標」，請問依台灣能源管理法是否合規？',
            opts: [
              '不合規！熱能節約量折算認列法定節電率設有 50% 上限，其餘至少 50% 仍須來自電力系統實質節電',
              '完全合規，只要總熱值換算大於 1% 即可 100% 抵充',
              '不合規，熱能節約完全不得折算計入法定節電率',
              '只要廠內通過 ISO 50001 即可豁免 50% 上限限制'
            ],
            ans: 'A',
            radar: '能管法紅線：熱能折算上限 50%；ISO 50001 不可豁免法規',
            wrongBasis: '門檻邊界誤判與法規張冠李戴！誤以為熱能可 100% 抵充或 ISO 50001 可豁免法遵。',
            rightBasis: '依經濟部能源署大用戶節電申報規範，熱能折算節電上限為目標之 50%，且須具 ISO/IEC 17025 熱值與原始憑證保存 6 年。',
            statuteId: 'stat-deep-energy'
          }
        ]
      }
    },
    pump: {
      key: 'pump',
      name: '⑤ 泵浦與風機系統（Pump & Fan VFD）',
      acronyms: ['[IPMVP]', '[VFD]', '[BEP]', '[True RMS]', '[RA]', '[NRA]', '[Option B]'],
      conceptSummary: '離心式泵浦與風機在純摩擦阻力系統遵守流體相似定律（Q ∝ N、H ∝ N²、P ∝ N³），降頻 20% 理論軸功率剩 51.2%。實務須全開原節流閥門、確認靜壓頭（Static Head）占比並於變頻器輸入側實測。',
      contrastWrong: '❌ 直接拿 (f₂/60)³ 套進高靜壓頭揚水系統當實測節電；或把一般鉤表夾在變頻器輸出側（PWM 波形）估算功率。',
      contrastRight: '✅ 採 Option B 在變頻器「電源輸入側（Line Side）」以 True RMS 電表連續實測實功（自然納入 VFD 2%–4% 損耗），搭配流量計與壓差表校核 BEP 效率點。',
      statute: {
        source: 'IPMVP Option B（流體變頻）＆ 電力諧波／計量準則',
        target: 'VFD 輸入端三相 True RMS 功率表（±0.5%，含諧波 THD 檢核）；超音波流量計須滿足 10D/5D 直管段；含靜壓頭系統嚴禁純套三次方推估。',
        duty: '改裝變頻後須實地查驗原節流出口閥是否全開、確認變頻器未被現場人員切回工頻旁通（Bypass），並監控馬達最低頻率與溫升保護。',
        penalty: '若僅憑三次方公式估算高靜壓頭系統節電，或於 PWM 輸出端量測導致數據嚴重高估，查驗將判定違背保守性與精確性原則而遭退件！'
      },
      scenario: {
        story: '【石化冷卻水泵變頻改造情境】某製程冷卻水泵（50 kW、60 Hz）原採出口閥門關小至 65% 節流控制。改裝變頻器（效率 97%）並將出口閥門全開，依製程流量需求降頻至 48 Hz 運轉。現場檢視發現該迴路屬開式冷卻水塔系統，具有佔總揚程 35% 的固定靜壓頭（Static Head）。',
        questions: [
          {
            stage: '子題 1｜量測邊界與 Option 選型',
            q: '本變頻泵浦 M&V 電力表應裝設於何處，且應選用哪一 IPMVP 選項？',
            opts: [
              'Option B，將三相 True RMS 功率分析儀裝於變頻器「電源輸入側（Line Side）」，並同步量測流量與揚程壓差',
              'Option B，將一般交流鉤表夾於變頻器「馬達輸出側（Load Side）」即可',
              'Option A，直接讀取變頻器面板頻率，以 (48/60)³ 換算當作實測功率',
              'Option C，以廠區總變電站電表扣減計算此 50 kW 泵浦節電'
            ],
            ans: 'A',
            radar: 'VFD 輸入側 True RMS 實測（含損耗＋避開 PWM 失真）＋Option B',
            wrongBasis: '變頻器輸出側為高頻 PWM 調變波，一般鉤表會嚴重失真，且漏算變頻器本身 2%–4% 轉換損耗。',
            rightBasis: '裝於變頻器輸入側之 True RMS 電表可精準量得總輸入實功並符合保守原則，同步檢核電力諧波 THD。',
            statuteId: 'stat-ipmvp-opt'
          },
          {
            stage: '子題 2｜基準線調整與節能量計算',
            q: '因本迴路含 35% 固定靜壓頭，降頻至 48 Hz（80% 轉速）時，實際省電率與純摩擦理論三次方（省 47.2%）相比會如何？',
            opts: [
              '實際省電率會明顯「低於」47.2%，因系統須克服固定靜壓頭使工作點偏離相似曲線，必以電表實測值為準',
              '實際省電率會「高於」47.2%，因靜壓頭有助推動水流',
              '兩者完全相同，靜壓頭不影響相似定律三次方',
              '降頻至 48 Hz 時泵浦必定完全無水流'
            ],
            ans: 'A',
            radar: '高靜壓頭使實際節電低於三次方理論值，禁止公式取代實測',
            wrongBasis: '觀念陌生！高靜壓頭會墊高最低運轉頻率並壓縮三次方省電空間，直接套公式會嚴重高估節能量。',
            rightBasis: 'IPMVP 保守原則與工程物理要求：含靜壓頭系統必以輸入側電表實測實功對照流量基準線核定節電。',
            statuteId: 'stat-ashrae14'
          },
          {
            stage: '子題 3｜申報與不確定度查驗門檻判斷',
            q: '加拿大 BAS 實務教訓與 IPMVP 現場查驗規定，即使報表數據完美，仍須於現場執行哪項關鍵查核？',
            opts: [
              '實地查驗原節流閥是否全開、確認變頻器未遭人為切換至工頻旁通（Bypass），並核對儀表校準有效日期',
              '只需線上檢視 Excel 報表之 R² 是否 ≥ 0.75 即可免現場查驗',
              '只需檢查馬達銘牌出廠年份即可',
              '若業主已簽署合約即可免除現場運轉驗證（Operational Verification）'
            ],
            ans: 'A',
            radar: '運轉驗證（OV）必親赴現場：防變頻切旁通、防節流閥未全開',
            wrongBasis: '否定詞與例外漏看！IPMVP 明確要求無論報表多完整都必須執行現場運轉驗證（OV）。',
            rightBasis: '防範現場操作人員因誤報警切回工頻旁通或重關閥門導致節電歸零，屬於 M&V 品質保證核心要件。',
            statuteId: 'stat-iso50015'
          }
        ]
      }
    },
    lighting: {
      key: 'lighting',
      name: '④ 照明與空調互動系統（Lighting & HVAC）',
      acronyms: ['[IPMVP]', '[Option A]', '[Option B]', '[IEQ]', '[FPC]', '[90/10]', '[COP]'],
      conceptSummary: '照明汰換為 Option A 最經典應用：抽樣實測改裝前後「實功 kW（含安定器／驅動器）」並約定固定點燈時數；位於空調區時須評估減少發熱帶來之冷房正向互動效應，且必測作業面照度（Lux）防偷工減料。',
      contrastWrong: '❌ 只看燈管標示瓦數不測安定器、忽略工作面照度下降，或在導入人感／晝光調光後仍硬用 Option A 約定運轉時數。',
      contrastRight: '✅ 依 90/10 法則（n₀=68＋FPC 無條件進位）抽測實功 kW、以 JIS Class AA 照度計驗證 IEQ、納入冷房互動效應（ΔE_light / COP）；若含調光控制則升級 Option B 實測時數。',
      statute: {
        source: 'IPMVP Option A 抽樣準則 ＆ CNS 室內照度 IEQ 規範',
        target: '90% 信賴水準／±10% 相對精度下無限母體基準樣本數 n₀ ＝ 68（CV=0.5）；小母體套用 FPC：n ＝ ceil(68N / (68＋N))；照度計精度 ±4%。',
        duty: '改裝前後於同位置、同條件實測工作面照度（Lux）佐證服務品質一致；含人感或晝光調光時須加裝點燈記錄器量測真實運轉時數。',
        penalty: '以「拔燈管、降亮度」低於 CNS 工作照度標準所換取之省電，屬犧牲服務品質的假節能，不符 IPMVP 規範且查驗不予認列！'
      },
      scenario: {
        story: '【辦公大樓照明汰換與晝光調光情境】某空調辦公大樓共有 N ＝ 200 盞傳統 T8 螢光燈具（含安定器實測 44 W），全面改為高效率 LED 燈具（實測 18 W），其中 A 區維持固定上班排程（約定年 3,000 小時），B 區額外加裝「人感偵測＋晝光自動調光器」。全棟空調冷房平均 COP ＝ 4.0。',
        questions: [
          {
            stage: '子題 1｜量測邊界與 Option 選型',
            q: '針對固定排程的 A 區與加裝人感／晝光調光的 B 區，最適當的 IPMVP 選項組合為何？',
            opts: [
              'A 區採 Option A（抽樣實測功率、約定時數）；B 區因調光使運轉時數／負載變為關鍵參數，須採 Option B 連續實測功率與時數',
              'A、B 兩區皆可採 Option A，並由廠商自行估算調光省電 30%',
              'A、B 兩區皆須採 Option D 電腦熱模擬',
              '僅 B 區需要量測照度，A 區不需量測照度'
            ],
            ans: 'A',
            radar: '固定排程選 Option A；人感／晝光調光使時數變關鍵參數 ➔ 必選 Option B',
            wrongBasis: '法規與選項張冠李戴！人感調光下運轉時數波動大且直接決定節電量，絕不可任意約定。',
            rightBasis: 'IPMVP 明訂關鍵參數必須實測：固定排程照明功率為關鍵參數（Option A），調光照明則功率與時數皆須實測（Option B）。',
            statuteId: 'stat-ipmvp-opt'
          },
          {
            stage: '子題 2｜基準線調整與節能量計算',
            q: '若全部 200 盞燈具（單盞省 26 W，年 3,000 小時）皆位於 COP ＝ 4.0 之冷房空調區，計入正向冷房互動效應後之總年節電量為？',
            opts: [
              '19,500 kWh（照明直接 15,600 kWh ＋ 冷房互動 3,900 kWh）',
              '15,600 kWh（僅計照明直接節電，互動效應必為零）',
              '11,700 kWh（15,600 − 3,900，照明省電反增冷氣耗電）',
              '62,400 kWh（15,600 × 4.0）'
            ],
            ans: 'A',
            radar: '直接 200×0.026×3000=15,600；冷房加分 15,600÷4.0=3,900；總 19,500',
            wrongBasis: '單位與係數換算陷阱！誤乘 COP 或漏算照明減熱對冷房的正向省電貢獻。',
            rightBasis: '每減少 1 kWh 室內照明發熱，COP=4.0 的空調少耗 0.25 kWh，故總節電 ＝ 15,600 × (1 + 1/4) ＝ 19,500 kWh。',
            statuteId: 'stat-deep-energy'
          },
          {
            stage: '子題 3｜申報與不確定度查驗門檻判斷',
            q: '對本大樓 N ＝ 200 盞同型燈具執行 90/10 抽樣（基準 n₀ ＝ 68），套用有限母體修正（FPC）後最少須抽測幾盞？',
            opts: [
              '51 盞（68 × 200 ÷ (68 ＋ 200) ＝ 50.75，無條件進位為 51 盞）',
              '50 盞（四捨五入或無條件捨去）',
              '68 盞（不可使用 FPC 修正）',
              '20 盞（固定抽 10% 即可）'
            ],
            ans: 'A',
            radar: 'FPC ＝ 68×200/(68+200) ＝ 50.75 ➔ 保守無條件進位＝51 盞',
            wrongBasis: '門檻邊界誤判！樣本數計算必須「無條件進位（ceil）」才能保證達 90/10 精度，不可捨去為 50。',
            rightBasis: 'n ＝ ceil(n₀N / (n₀ + N)) ＝ ceil(13600 / 268) ＝ ceil(50.746) ＝ 51 盞。',
            statuteId: 'stat-ashrae14'
          }
        ]
      }
    }
  };

  var STATUTE_MAP = {};
  STATUTORY_FOUR_PART_CARDS.forEach(function (c) { STATUTE_MAP[c.id] = c; });
  STATUTE_MAP['stat-ipmvp-opt'] = {
    id: 'stat-ipmvp-opt',
    source: 'IPMVP Core Concepts（Options A / B / C / D 選型準則）',
    target: 'A（定載定時點測關鍵參數）｜B（變頻動態隔離全測）｜C（多措施全廠總表且節電率 ≥ 10%）｜D（新建無基線模擬且必以 12 個月實測校準）。',
    duty: '施工前須鎖定選項、邊界、靜態因子清冊與儀表精度，並將互動效應納入邊界或於計畫書明確定量估算。',
    penalty: '全廠節電 < 10% 硬套 Option C、動態調光硬套 Option A、或 Option D 未實測校準者，查驗直接不予採計！'
  };

  // ==================== 3. IndexedDB Offline Cache + 3s Timeout Fetch ====================

  function openIdb() {
    return new Promise(function (resolve, reject) {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      var req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = function (ev) {
        var db = ev.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('IDB open failed')); };
    });
  }

  function idbGet(key) {
    return openIdb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(IDB_STORE, 'readonly');
        var req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      });
    }).catch(function () { return null; });
  }

  function idbSet(key, val) {
    return openIdb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(val, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      });
    }).catch(function () { return false; });
  }

  function idbClearAll() {
    return openIdb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      });
    }).catch(function () { return false; });
  }

  function fetchWithTimeout(url, timeoutMs) {
    var ms = timeoutMs || FETCH_TIMEOUT_MS;
    if (typeof fetch !== 'function') return Promise.reject(new Error('fetch unavailable'));
    return new Promise(function (resolve, reject) {
      var done = false;
      var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (!done) {
          done = true;
          if (ctrl) { try { ctrl.abort(); } catch (e) {} }
          reject(new Error('FETCH_TIMEOUT_' + ms + 'MS'));
        }
      }, ms);
      fetch(url, ctrl ? { signal: ctrl.signal, cache: 'no-store' } : { cache: 'no-store' })
        .then(function (res) {
          clearTimeout(timer);
          if (!done) {
            done = true;
            if (!res.ok) reject(new Error('HTTP_' + res.status));
            else resolve(res);
          }
        })
        .catch(function (err) {
          clearTimeout(timer);
          if (!done) {
            done = true;
            reject(err);
          }
        });
    });
  }

  // ==================== 4. XSS-Safe TextNode + DocumentFragment Semantic Highlighter ====================

  var HL_NEG_RE = /(不包含|不得|不允許|不逾|不予採計|嚴禁|禁止|不可|並非|不計入|切忌)/g;
  var HL_ACR_RE = /\b(IPMVP|ECM|CV\(RMSE\)|NMBE|ASHRAE\s*14|ISO\s*50001|ISO\s*50015|ISO\/IEC\s*17025|COP|kW\/RT|kWh\/Nm³|kW\/CMM|EnPI|EnB|SEU|FSU|VFD|RTD|BAS|IEQ|SRSS|FPC|CUSUM|T-REC|ESCO|NRA|RA|BEP|M&V|LHV|CAR)\b/g;
  var HL_NUM_RE = /(±?\d+(?:\.\d+)?(?:\s*%|\s*kW\/RT|\s*kW|\s*RT|\s*°C|\s*Hz|\s*kg\/cm²|\s*m³|\s*小時|\s*年|\s*盞)|\b(?:0\.466|0\.495|0\.509|0\.601|0\.75|90\/10|n₀\s*[=＝]\s*68|800\s*kW|10,000\s*kW|114–117)\b)/g;

  function buildCombinedHighlightRegex() {
    return new RegExp(
      '(?<neg>' + HL_NEG_RE.source + ')' +
      '|(?<acr>' + HL_ACR_RE.source + ')' +
      '|(?<num>' + HL_NUM_RE.source + ')',
      'g'
    );
  }

  function applySemanticHighlight(rootEl) {
    if (!rootEl || typeof document === 'undefined' || !document.createTreeWalker) return;
    var skipTags = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, INPUT: 1, SELECT: 1, OPTION: 1, SVG: 1, BUTTON: 1 };
    var walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var p = node.parentElement;
        while (p && p !== rootEl) {
          if (skipTags[p.tagName] || p.classList.contains('hl-neg') || p.classList.contains('hl-num') || p.classList.contains('hl-acronym') || p.classList.contains('ux-no-hl')) {
            return NodeFilter.FILTER_REJECT;
          }
          p = p.parentElement;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    var nodes = [];
    var cur;
    while ((cur = walker.nextNode())) nodes.push(cur);

    var re = buildCombinedHighlightRegex();
    nodes.forEach(function (textNode) {
      var text = textNode.nodeValue;
      re.lastIndex = 0;
      if (!re.test(text)) return;
      re.lastIndex = 0;

      var frag = document.createDocumentFragment();
      var lastIdx = 0;
      var m;
      while ((m = re.exec(text)) !== null) {
        if (m.index > lastIdx) {
          frag.appendChild(document.createTextNode(text.slice(lastIdx, m.index)));
        }
        var span = document.createElement('span');
        if (m.groups && m.groups.neg) {
          span.className = 'hl-neg';
        } else if (m.groups && m.groups.acr) {
          span.className = 'hl-acronym';
        } else {
          span.className = 'hl-num';
        }
        span.textContent = m[0];
        frag.appendChild(span);
        lastIdx = m.index + m[0].length;
        if (m.index === re.lastIndex) re.lastIndex++;
      }
      if (lastIdx < text.length) {
        frag.appendChild(document.createTextNode(text.slice(lastIdx)));
      }
      if (textNode.parentNode) {
        textNode.parentNode.replaceChild(frag, textNode);
      }
    });
  }

  // ==================== 5. Pure TTS (No Extra Prefix) + Wrong-Answer Audio ====================

  function isAudioModeEnabled() {
    try { return localStorage.getItem('ipmvp_ux_audio_mode') !== '0'; } catch (e) { return true; }
  }

  function setAudioModeEnabled(on) {
    try { localStorage.setItem('ipmvp_ux_audio_mode', on ? '1' : '0'); } catch (e) {}
    var chk = document.getElementById('ux-audio-toggle');
    if (chk) chk.checked = !!on;
  }

  function speakPure(text) {
    if (!('speechSynthesis' in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      var clean = String(text).replace(/[#*_`]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!clean) return;
      var u = new SpeechSynthesisUtterance(clean);
      u.lang = 'zh-TW';
      u.rate = 1.0;
      window.speechSynthesis.speak(u);
    } catch (e) { /* ignore speech synthesis errors */ }
  }

  function speakWrongAnswerCue(correctLabel, radarText, greenBasis) {
    if (!isAudioModeEnabled()) return;
    var parts = [correctLabel, radarText, greenBasis].filter(Boolean);
    speakPure(parts.join('。'));
  }

  // ==================== 6. Persistent State, API Key Idle Auto-Lock & GAS Sync ====================

  var STATE = {
    readingMode: 'compact', // 'compact' | 'full'
    fontLarge: false,
    offlineMode: false,
    noticesInfo: parseOfficialNotices(null),
    readUnits: ['L1_Core'],
    srPool: {},
    unitErrorStreak: {},
    activeUtility: 'chiller',
    calcMachines: {},
    calcVariants: {},
    scenarioAnswers: {},
    drawer: { open: false, title: '', items: [], idx: 0, answers: {}, isSprint: false },
    gearSearch: { query: '', page: 1, pageSize: 20 },
    apiKeyLocked: false,
    apiKeyLastActive: Date.now(),
    apiKeyTimerId: null
  };

  function loadLocalUxState() {
    try {
      var rm = localStorage.getItem('ipmvp_ux_reading_mode');
      if (rm === 'full' || rm === 'compact') STATE.readingMode = rm;
      STATE.fontLarge = localStorage.getItem('ipmvp_ux_font_large') === '1';
      var ru = safeJsonParse(localStorage.getItem('ipmvp_ux_read_units'), ['L1_Core']);
      if (Array.isArray(ru) && ru.length) STATE.readUnits = ru;
      var sr = safeJsonParse(localStorage.getItem('ipmvp_ux_sr_pool'), {});
      if (sr && typeof sr === 'object') STATE.srPool = sr;
    } catch (e) {}
  }

  function saveLocalUxState() {
    try {
      localStorage.setItem('ipmvp_ux_reading_mode', STATE.readingMode);
      localStorage.setItem('ipmvp_ux_font_large', STATE.fontLarge ? '1' : '0');
      localStorage.setItem('ipmvp_ux_read_units', JSON.stringify(STATE.readUnits));
      localStorage.setItem('ipmvp_ux_sr_pool', JSON.stringify(STATE.srPool));
    } catch (e) {}
    idbSet('ux_progress', {
      version: ENGINE_VERSION,
      updatedAt: Date.now(),
      readUnits: STATE.readUnits,
      srPool: STATE.srPool
    });
  }

  function markUnitRead(subId) {
    if (!subId || SUB_TOPIC_ORDER.indexOf(subId) === -1) return;
    if (STATE.readUnits.indexOf(subId) === -1) {
      STATE.readUnits.push(subId);
      saveLocalUxState();
    }
    updateMicroDashboard();
  }

  function getWrongStatsLocal() {
    try { return safeJsonParse(localStorage.getItem('ipmvp_wrong_stats_v2'), {}); } catch (e) { return {}; }
  }

  function recordGlobalStat(qid, unit, isCorrect, meta) {
    var st = getWrongStatsLocal();
    if (!st[qid]) st[qid] = { unit: unit || 'L1_Core', attempts: 0, wrongs: 0 };
    st[qid].attempts += 1;
    if (!isCorrect) st[qid].wrongs += 1;
    try { localStorage.setItem('ipmvp_wrong_stats_v2', JSON.stringify(st)); } catch (e) {}

    // Spaced repetition update
    if (!isCorrect || STATE.srPool[qid]) {
      STATE.srPool[qid] = scheduleSpacedRepetition(STATE.srPool[qid], isCorrect, Date.now());
      if (meta && meta.q) STATE.srPool[qid].q = meta.q;
      if (meta && meta.unit) STATE.srPool[qid].unit = meta.unit;
      saveLocalUxState();
    }

    // 3-Strike Gentle 30-second Brake per unit
    var uKey = unit || 'L1_Core';
    if (!isCorrect) {
      STATE.unitErrorStreak[uKey] = (STATE.unitErrorStreak[uKey] || 0) + 1;
      if (STATE.unitErrorStreak[uKey] >= 3) {
        STATE.unitErrorStreak[uKey] = 0;
        showThreeStrikeBrake(uKey);
      }
    } else {
      STATE.unitErrorStreak[uKey] = 0;
    }

    updateMicroDashboard();
  }

  function showThreeStrikeBrake(unitKey) {
    var el = document.getElementById('ux-brake-toast');
    if (!el) return;
    var left = 30;
    el.innerHTML =
      '<div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">' +
        '<div><strong>🧘 溫和 30 秒煞車提示（' + esc(unitKey) + ' 連續錯 3 題）</strong><div style="font-size:0.84rem; margin-top:2px;">先深呼吸 30 秒，複習「量測邊界 → 獨立變數 → 門檻紅線」三口訣再繼續刷題！</div></div>' +
        '<div style="display:flex; align-items:center; gap:8px;">' +
          '<span id="ux-brake-sec" style="background:#991B1B; color:#FFF; padding:4px 10px; border-radius:999px; font-weight:900;">30s</span>' +
          '<button type="button" class="ux-mini-btn" data-ux-act="close-brake">我已靜心，繼續</button>' +
        '</div>' +
      '</div>';
    el.classList.add('open');
    if (el._timer) clearInterval(el._timer);
    el._timer = setInterval(function () {
      left -= 1;
      var secEl = document.getElementById('ux-brake-sec');
      if (secEl) secEl.textContent = left + 's';
      if (left <= 0) {
        clearInterval(el._timer);
        el.classList.remove('open');
      }
    }, 1000);
  }

  // Gemini API Key 15-min idle auto-lock + One-Click Burn
  function touchApiKeyActivity() {
    STATE.apiKeyLastActive = Date.now();
    if (STATE.apiKeyLocked) {
      updateApiKeyStatusUi();
    }
  }

  function checkApiKeyIdleLock() {
    var hasKey = false;
    try { hasKey = !!localStorage.getItem('gemini_api_key'); } catch (e) {}
    if (!hasKey) {
      STATE.apiKeyLocked = false;
      updateApiKeyStatusUi();
      return;
    }
    if (Date.now() - STATE.apiKeyLastActive >= API_KEY_IDLE_MS) {
      STATE.apiKeyLocked = true;
      var inp = document.getElementById('ux-gemini-key-input');
      if (inp) inp.value = '';
      updateApiKeyStatusUi();
    }
  }

  function updateApiKeyStatusUi() {
    var badge = document.getElementById('ux-key-status-badge');
    if (!badge) return;
    var saved = '';
    try { saved = localStorage.getItem('gemini_api_key') || ''; } catch (e) {}
    if (!saved) {
      badge.textContent = '未設定金鑰（離線規則引擎運作中）';
      badge.style.background = '#E2E8F0';
      badge.style.color = '#334155';
    } else if (STATE.apiKeyLocked) {
      badge.textContent = '🔒 閒置 15 分鐘已自動上鎖（需重新解鎖或銷毀）';
      badge.style.background = '#FEF3C7';
      badge.style.color = '#92400E';
    } else {
      badge.textContent = '✅ 已本機儲存（15 分鐘無操作自動鎖定）';
      badge.style.background = '#DCFCE7';
      badge.style.color = '#14532D';
    }
  }

  function burnGeminiApiKey() {
    try { localStorage.removeItem('gemini_api_key'); } catch (e) {}
    STATE.apiKeyLocked = false;
    var inp = document.getElementById('ux-gemini-key-input');
    if (inp) inp.value = '';
    updateApiKeyStatusUi();
    showToast('🔥 已徹底銷毀 localStorage 中的 Gemini API Key！');
  }

  function syncWithGas() {
    var gasUrl = '';
    try { gasUrl = (localStorage.getItem('ipmvp_gas_sync_url') || '').trim(); } catch (e) {}
    var statusEl = document.getElementById('ux-gas-status');
    if (!gasUrl || !/^https:\/\/script\.google(?:usercontent)?\.com\//.test(gasUrl)) {
      if (statusEl) statusEl.textContent = '⚠️ 請先輸入合法的 https://script.google.com/... 網址（僅允許白名單網域）。';
      return;
    }
    var payload = {
      updatedAt: Date.now(),
      readUnits: STATE.readUnits,
      srPool: STATE.srPool,
      wrongStats: getWrongStatsLocal()
    };
    if (statusEl) statusEl.textContent = '同步中（3 秒逾時自動降級純離線）...';
    fetchWithTimeout(gasUrl, FETCH_TIMEOUT_MS)
      .then(function (r) { return r.json(); })
      .then(function (remote) {
        var merged = mergeGasSyncProgress(payload, remote);
        STATE.readUnits = merged.readUnits;
        STATE.srPool = merged.srPool;
        try { localStorage.setItem('ipmvp_wrong_stats_v2', JSON.stringify(merged.wrongStats)); } catch (e) {}
        saveLocalUxState();
        updateMicroDashboard();
        if (statusEl) statusEl.textContent = '✅ 已完成聯集累積＋Last-Write-Wins 雙向合併！';
      })
      .catch(function () {
        STATE.offlineMode = true;
        updateMicroDashboard();
        if (statusEl) statusEl.textContent = '📡 3 秒逾時或離線：已自動降級為純離線模式，進度安全留存於 IndexedDB。';
      });
  }

  // ==================== 7. Official Notices Loader (3s Timeout + IndexedDB Cache Bust) ====================

  function initOfflineAndNotices() {
    // Cache version bust check
    idbGet('cache_version').then(function (ver) {
      if (ver && ver !== ENGINE_VERSION) {
        return idbClearAll().then(function () { return idbSet('cache_version', ENGINE_VERSION); });
      }
      if (!ver) return idbSet('cache_version', ENGINE_VERSION);
    });

    if (location.protocol === 'file:') {
      STATE.offlineMode = true;
      STATE.noticesInfo = parseOfficialNotices(null);
      updateMicroDashboard();
      return;
    }

    fetchWithTimeout('../data/official_notices.json?v=' + encodeURIComponent(ENGINE_VERSION), FETCH_TIMEOUT_MS)
      .then(function (res) { return res.text(); })
      .then(function (txt) {
        STATE.offlineMode = false;
        STATE.noticesInfo = parseOfficialNotices(txt);
        idbSet('official_notices_raw', txt);
        updateMicroDashboard();
      })
      .catch(function () {
        STATE.offlineMode = true;
        idbGet('official_notices_raw').then(function (cached) {
          STATE.noticesInfo = parseOfficialNotices(cached);
          updateMicroDashboard();
        });
      });
  }

  // ==================== 8. HTML Escape & Toast Helpers ====================

  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    var t = document.getElementById('ux-toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('open');
    clearTimeout(t._tid);
    t._tid = setTimeout(function () { t.classList.remove('open'); }, 2600);
  }

  function copyToClipboard(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(okMsg || '已複製到剪貼簿！');
      }).catch(function () { fallbackCopy(text, okMsg); });
    } else {
      fallbackCopy(text, okMsg);
    }
  }

  function fallbackCopy(text, okMsg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast(okMsg || '已複製到剪貼簿！'); } catch (e) { showToast('複製失敗，請手動選取'); }
    document.body.removeChild(ta);
  }

  // ==================== 9. Top Micro-Dashboard & Reading Mode Rendering ====================

  function getActiveSpacedRepetitionDueCount() {
    var now = Date.now();
    var due = 0;
    Object.keys(STATE.srPool).forEach(function (k) {
      var r = STATE.srPool[k];
      if (r && !r.cleared && (r.nextReviewAt || 0) <= now + 86400000) due++;
    });
    return due;
  }

  function updateMicroDashboard() {
    var readEl = document.getElementById('ux-dash-read');
    var mastEl = document.getElementById('ux-dash-mastery');
    var examEl = document.getElementById('ux-dash-exam');
    var srBtn = document.getElementById('ux-dash-sr-btn');
    var offEl = document.getElementById('ux-dash-offline');

    var readCount = Math.min(SUB_TOPIC_ORDER.length, STATE.readUnits.length);
    if (readEl) readEl.textContent = '📖 已讀單元 ' + readCount + '/' + SUB_TOPIC_ORDER.length;

    var st = getWrongStatsLocal();
    var totAtt = 0, totWrg = 0;
    Object.keys(st).forEach(function (k) {
      totAtt += (st[k].attempts || 0);
      totWrg += (st[k].wrongs || 0);
    });
    var masteryPct = totAtt > 0 ? Math.max(0, Math.round(((totAtt - totWrg) / totAtt) * 100)) : 0;
    if (mastEl) mastEl.textContent = '🎯 測驗精熟度 ' + masteryPct + '%';

    var info = STATE.noticesInfo || parseOfficialNotices(null);
    if (examEl && info.next_exam) {
      examEl.textContent = '⏳ 考期倒數 ' + info.next_exam.days_left + ' 天（' + info.next_exam.exam_date + '）';
      examEl.title = info.next_exam.name + '｜資料更新：' + info.updated_at;
    }

    var dueCnt = getActiveSpacedRepetitionDueCount();
    if (srBtn) srBtn.textContent = '🔁 間隔複習 (' + dueCnt + ')';

    if (offEl) {
      offEl.textContent = STATE.offlineMode ? '📡 純離線模式' : '🟢 線上同步就緒';
      offEl.className = 'ux-dash-chip ' + (STATE.offlineMode ? 'is-offline' : 'is-online');
    }
  }

  function applyReadingMode() {
    document.body.classList.toggle('ux-mode-compact', STATE.readingMode === 'compact');
    document.body.classList.toggle('ux-mode-full', STATE.readingMode === 'full');
    var btnC = document.getElementById('ux-rm-compact');
    var btnF = document.getElementById('ux-rm-full');
    if (btnC) btnC.classList.toggle('active', STATE.readingMode === 'compact');
    if (btnF) btnF.classList.toggle('active', STATE.readingMode === 'full');
  }

  function applyFontScale() {
    document.body.classList.toggle('ux-font-large', STATE.fontLarge);
    var btn = document.getElementById('ux-mob-font-btn');
    if (btn) btn.textContent = STATE.fontLarge ? 'A 19px' : 'A 16px';
  }

  // ==================== 10. Render Options A/B/C/D Condition Matrix & 4-Part Statutory Cards ====================

  function renderConditionMatrixSection() {
    var rootEl = document.getElementById('ipmvp-condition-matrix-root');
    if (!rootEl) return;

    var matrixHtml = CONDITION_MATRIX_DATA.map(function (c) {
      return '<article class="ux-cond-card" style="--accent:' + c.color + ';">' +
        '<div class="ux-cond-head">' +
          '<span class="ux-cond-badge" style="background:' + c.color + ';">' + esc(c.badge) + '</span>' +
          '<h4>' + esc(c.title) + '</h4>' +
        '</div>' +
        '<div class="ux-pillar-grid">' +
          '<div class="ux-pillar"><strong>① 量測邊界鎖定</strong><p>' + esc(c.boundary) + '</p></div>' +
          '<div class="ux-pillar"><strong>② 實測／推估參數對照</strong><p>' + esc(c.params) + '</p></div>' +
          '<div class="ux-pillar is-redline"><strong>③ 例行／非例行基線調整觸發紅線</strong><p>' + esc(c.redline) + '</p></div>' +
        '</div>' +
        '<div class="ux-fulltext-detail"><strong>📖 完整條文與技術推導：</strong>' + esc(c.fullText) + '</div>' +
        '<div class="ux-card-footer">' +
          '<button type="button" class="ux-xref-pill calc" data-ux-act="jump-calc" data-sys="' + esc(c.calcTarget) + '">[相關計算] 5步實戰拆解 ➔</button>' +
          '<button type="button" class="ux-xref-pill law" data-ux-act="open-statute" data-statute="' + esc(c.statuteId) + '">[相關法條] 四格規範卡</button>' +
          '<button type="button" class="ux-xref-pill quiz" data-ux-act="open-drawer-unit" data-unit="L1_Core">🎯 滑出 3 題小測</button>' +
          '<button type="button" class="ux-xref-pill md" data-ux-act="export-md-card" data-title="' + esc(c.title) + '" data-unit="L1_Core" data-basis="' + esc(c.redline) + '">📋 Obsidian</button>' +
        '</div>' +
      '</article>';
    }).join('');

    var statHtml = STATUTORY_FOUR_PART_CARDS.map(function (st) {
      return '<article class="reg-4part-card" data-statute-id="' + esc(st.id) + '">' +
        '<div class="reg-b1-source">📜 ' + esc(st.source) + '</div>' +
        '<div class="reg-b2-target"><strong>🎯 適用對象與門檻：</strong>' + esc(st.target) + '</div>' +
        '<div class="reg-b3-duty"><strong>📋 法定義務與時限：</strong>' + esc(st.duty) + '</div>' +
        '<div class="reg-b4-penalty"><strong>🚨 罰則／驗證退件紅線：</strong>' + esc(st.penalty) + '</div>' +
        '<div class="ux-fulltext-detail"><strong>📖 完整法規補充說明：</strong>' + esc(st.fullText) + '</div>' +
        '<div class="ux-card-footer">' +
          '<button type="button" class="ux-xref-pill calc" data-ux-act="jump-calc" data-sys="' + esc(st.calcTarget) + '">[相關計算] 範例驗算 ➔</button>' +
          '<button type="button" class="ux-xref-pill law" data-ux-act="open-statute" data-statute="' + esc(st.id) + '">[相關法條] 獨立聚焦檢視</button>' +
          '<button type="button" class="ux-xref-pill md" data-ux-act="export-md-card" data-title="' + esc(st.source) + '" data-unit="L1_Core" data-basis="' + esc(st.target + ' ' + st.penalty) + '">📋 Obsidian</button>' +
        '</div>' +
      '</article>';
    }).join('');

    rootEl.innerHTML =
      '<div class="ux-section-shell">' +
        '<div class="ux-section-hdr">' +
          '<div>' +
            '<span class="ux-kicker">條件矩陣引擎・三支柱拆解</span>' +
            '<h3>Options A / B / C / D 與雙重基線調整（±RA / ±NRA）條件矩陣卡</h3>' +
          '</div>' +
          '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
            '<button type="button" class="ux-mini-btn" data-ux-act="open-drawer-unit" data-unit="L1_Core">🎯 本區 3 題微測驗</button>' +
            '<button type="button" class="ux-mini-btn" data-ux-act="start-sprint30">⚡ 考前 10 分鐘 30 題</button>' +
          '</div>' +
        '</div>' +
        '<div class="eq-scroll-wrap ux-formula-ribbon"><strong>核心公式速查：</strong><code>E_save = (E_base ± RA ± NRA) − E_rep</code> ｜ <code>COP = 3.517 / (kW/RT)</code> ｜ <code>CV(RMSE) ≤ 15%</code> ｜ <code>NMBE ≤ ±5%</code> ｜ <code>114年 EF = 0.466 kgCO₂e/度</code></div>' +
        '<div class="ux-cond-grid">' + matrixHtml + '</div>' +
        '<div class="ux-section-hdr" style="margin-top:20px;">' +
          '<div>' +
            '<span class="ux-kicker" style="background:#14532D;">法規四格拆解卡・114–117 深度節能規範</span>' +
            '<h3>深度節能、ASHRAE 14 統計紅線與 ISO 50015 四格法規要點卡</h3>' +
          '</div>' +
        '</div>' +
        '<div class="ux-reg-grid">' + statHtml + '</div>' +
      '</div>';

    applySemanticHighlight(rootEl);
  }

  // ==================== 11. Render Five Utility System Cases (4 Core Learning Modules) ====================

  function ensureUtilityState(sysKey) {
    if (!STATE.calcMachines[sysKey]) {
      STATE.calcMachines[sysKey] = createCalcStepStateMachine(5, 'practice');
    }
    if (!STATE.calcVariants[sysKey]) {
      STATE.calcVariants[sysKey] = generateWhatIfVariant(sysKey, 0);
    }
  }

  function renderFiveUtilitiesPanel(sysKey) {
    var rootEl = document.getElementById('ipmvp-five-utilities-root');
    if (!rootEl) return;
    var key = FIVE_UTILITIES_DATA[sysKey] ? sysKey : 'chiller';
    STATE.activeUtility = key;
    ensureUtilityState(key);

    var u = FIVE_UTILITIES_DATA[key];
    var mach = STATE.calcMachines[key];
    var calc = STATE.calcVariants[key];

    var pillsHtml = Object.keys(FIVE_UTILITIES_DATA).map(function (k) {
      var item = FIVE_UTILITIES_DATA[k];
      return '<button type="button" class="ux-util-tab' + (k === key ? ' active' : '') + '" data-ux-act="select-utility" data-sys="' + k + '">' + esc(item.name) + '</button>';
    }).join('');

    var acroHtml = u.acronyms.map(function (a) {
      return '<span class="hl-acronym">' + esc(a) + '</span>';
    }).join(' ');

    var stepColors = ['step-c1', 'step-c2', 'step-c3', 'step-c4', 'step-c5'];
    var stepsHtml = calc.steps.map(function (st, idx) {
      var isShown = (mach.mode === 'wrong') || (idx < mach.unlockedStep);
      var eqHtml = st.eq ? '<div class="eq-scroll-wrap ux-step-eq"><code>' + esc(st.eq) + '</code></div>' : '';
      return '<div class="ux-calc-step ' + stepColors[idx % 5] + (isShown ? ' unlocked' : ' locked') + (mach.mode === 'wrong' ? ' wrong-mode' : '') + '">' +
        '<div class="ux-step-hdr">' +
          '<span class="ux-step-tag">' + esc(st.label) + '</span>' +
          (isShown ? '<span class="ux-step-st">已展開</span>' : '<span class="ux-step-st">🔒 待解鎖</span>') +
        '</div>' +
        (isShown ? (eqHtml + '<p class="ux-step-body">' + esc(st.text) + '</p>') : '<p class="ux-step-locked-hint">點擊「解鎖下一步」或按鍵盤 Space 鍵逐步推導…</p>') +
      '</div>';
    }).join('');

    var letters = ['A', 'B', 'C', 'D'];
    var scenHtml = u.scenario.questions.map(function (sq, qi) {
      var qKey = key + '_q' + qi;
      var chosen = STATE.scenarioAnswers[qKey];
      var isCorrect = chosen === sq.ans;
      var optsHtml = sq.opts.map(function (optText, oi) {
        var L = letters[oi];
        var cls = 'ux-q-opt';
        var trapTagHtml = '';
        if (chosen) {
          if (L === sq.ans) cls += ' correct';
          else if (L === chosen && L !== sq.ans) cls += ' wrong';
          if (L !== sq.ans) {
            trapTagHtml = ' <span class="ux-trap-pill">' + esc(classifyDistractorTrap(optText)) + '</span>';
          }
        }
        return '<button type="button" class="' + cls + '" data-ux-act="answer-scen" data-sys="' + key + '" data-qi="' + qi + '" data-ans="' + L + '">(' + L + ') ' + esc(optText) + trapTagHtml + '</button>';
      }).join('');

      var diagHtml = '';
      if (chosen) {
        var errTagsHtml = ERROR_REASON_TAGS.map(function (rt) {
          var activeTag = (STATE.srPool[qKey] && STATE.srPool[qKey].reasonTag === rt) ? ' active' : '';
          return '<button type="button" class="ux-err-tag' + activeTag + '" data-ux-act="tag-reason" data-qid="' + qKey + '" data-reason="' + esc(rt) + '">' + esc(rt) + '</button>';
        }).join('');

        diagHtml =
          '<div class="ux-diag-panel">' +
            '<div class="ux-radar-banner">⚡ <strong>3 秒破題關鍵雷達：</strong>' + esc(sq.radar) + '</div>' +
            '<div class="ux-contrast-grid">' +
              '<div class="ux-contrast-red"><strong>❌ 考官陷阱與誤算（' + esc(classifyDistractorTrap(sq.wrongBasis)) + '）</strong><p>' + esc(sq.wrongBasis) + '</p></div>' +
              '<div class="ux-contrast-green"><strong>✅ 正確答案 (' + sq.ans + ') 與法規／工程依據</strong><p>' + esc(sq.rightBasis) + '</p></div>' +
            '</div>' +
            (!isCorrect
              ? '<div class="ux-err-row"><span>🏷️ 錯因自標（已排入 1d➔3d➔7d➔21d 間隔複習，連對 2 次消警）：</span>' + errTagsHtml + '</div>'
              : '<div style="font-size:0.84rem; font-weight:800; color:#15803D; margin-top:6px;">✅ 本子題答對！已更新精熟度統計。</div>') +
            '<div class="ux-card-footer">' +
              '<button type="button" class="ux-xref-pill law" data-ux-act="open-statute" data-statute="' + esc(sq.statuteId) + '">📜 原地查看法條卡</button>' +
              '<button type="button" class="ux-xref-pill calc" data-ux-act="open-clone" data-sys="' + key + '">🎲 立即練 1 題變形題</button>' +
              '<button type="button" class="ux-xref-pill md" data-ux-act="export-md-card" data-title="' + esc(u.name + ' - ' + sq.stage) + '" data-unit="L2_Sys" data-radar="' + esc(sq.radar) + '" data-wrong="' + esc(sq.wrongBasis) + '" data-basis="' + esc(sq.rightBasis) + '">📋 匯出 Obsidian MD</button>' +
              '<button type="button" class="ux-xref-pill tts" data-ux-act="speak-clean" data-text="' + esc('正確答案 ' + sq.ans + '。' + sq.radar + '。' + sq.rightBasis) + '">🔊 朗讀依據</button>' +
            '</div>' +
          '</div>';
      }

      return '<div class="ux-scen-q">' +
        '<div class="ux-scen-q-hdr"><span class="ux-scen-badge">' + esc(sq.stage) + '</span></div>' +
        '<p class="ux-scen-stem">' + esc(sq.q) + '</p>' +
        '<div class="ux-q-opts">' + optsHtml + '</div>' +
        diagHtml +
      '</div>';
    }).join('');

    rootEl.innerHTML =
      '<div class="ux-section-shell" id="ux-five-util-shell">' +
        '<div class="ux-section-hdr">' +
          '<div>' +
            '<span class="ux-kicker" style="background:#0F766E;">五大公用系統實戰・四核心學習模組</span>' +
            '<h3>' + esc(u.name) + '（觀念 × 四格法規 × 5 步計算 One by One × 1+3 工廠情境）</h3>' +
          '</div>' +
          '<button type="button" class="ux-mini-btn" data-ux-act="open-drawer-unit" data-unit="L2_Sys">🎯 滑出 L2_Sys 3 題小測</button>' +
        '</div>' +
        '<div class="ux-util-tabs">' + pillsHtml + '</div>' +

        '<!-- 模組 1：主題觀念 -->' +
        '<div class="ux-module-box">' +
          '<h4 class="ux-mod-title">模組 1｜主題觀念與關鍵縮寫</h4>' +
          '<div class="ux-acro-row">' + acroHtml + '</div>' +
          '<p style="margin:8px 0 12px;">' + esc(u.conceptSummary) + '</p>' +
          '<div class="ux-contrast-grid">' +
            '<div class="ux-contrast-red"><strong>常見現場／考場誤區</strong><p>' + esc(u.contrastWrong) + '</p></div>' +
            '<div class="ux-contrast-green"><strong>IPMVP 標準正確作法</strong><p>' + esc(u.contrastRight) + '</p></div>' +
          '</div>' +
        '</div>' +

        '<!-- 模組 2：法規／規範要點（四格拆解卡） -->' +
        '<div class="ux-module-box">' +
          '<h4 class="ux-mod-title">模組 2｜法規／規範要點（四格拆解卡）</h4>' +
          '<article class="reg-4part-card">' +
            '<div class="reg-b1-source">📜 ' + esc(u.statute.source) + '</div>' +
            '<div class="reg-b2-target"><strong>🎯 適用對象與門檻：</strong>' + esc(u.statute.target) + '</div>' +
            '<div class="reg-b3-duty"><strong>📋 法定義務與時限：</strong>' + esc(u.statute.duty) + '</div>' +
            '<div class="reg-b4-penalty"><strong>🚨 罰則／M&amp;V 退件紅線：</strong>' + esc(u.statute.penalty) + '</div>' +
          '</article>' +
          '<div class="ux-card-footer">' +
            '<button type="button" class="ux-xref-pill calc" data-ux-act="scroll-to-calc">[相關計算] 立即演練 5 步拆解 ↓</button>' +
            '<button type="button" class="ux-xref-pill law" data-ux-act="open-statute" data-statute="stat-deep-energy">[相關法條] 114–117 深度節能規範</button>' +
          '</div>' +
        '</div>' +

        '<!-- 模組 3：計算題 One by One（5 步拆解引擎 + 本地 What-If 生成器） -->' +
        '<div class="ux-module-box" id="ux-calc-engine-box">' +
          '<div class="ux-calc-topbar">' +
            '<h4 class="ux-mod-title" style="margin:0;">模組 3｜計算題 One by One（5 步拆解引擎）</h4>' +
            '<div class="ux-calc-mode-pills">' +
              '<button type="button" class="ux-mini-btn' + (mach.mode === 'practice' ? ' active' : '') + '" data-ux-act="calc-mode" data-sys="' + key + '" data-mode="practice">🎯 練習模式（逐步解鎖）</button>' +
              '<button type="button" class="ux-mini-btn' + (mach.mode === 'wrong' ? ' active' : '') + '" data-ux-act="calc-mode" data-sys="' + key + '" data-mode="wrong">🚨 錯題檢討模式（全展五色塊）</button>' +
              '<button type="button" class="ux-mini-btn is-whatif" data-ux-act="calc-whatif" data-sys="' + key + '">🎲 What-If 變形題（零 API）</button>' +
            '</div>' +
          '</div>' +
          '<div class="ux-calc-prompt">' +
            '<strong>' + esc(calc.title) + '</strong>' +
            '<p style="margin:6px 0 0;">' + esc(calc.prompt) + '</p>' +
          '</div>' +
          '<div class="ux-calc-ctrl-row">' +
            '<span class="ux-dots-badge" id="ux-calc-dots">進度：' + formatStepDots(mach.unlockedStep, 5) + ' (' + mach.unlockedStep + '/5)</span>' +
            '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
              '<button type="button" class="ux-btn-unlock" data-ux-act="calc-next" data-sys="' + key + '"' + (mach.unlockedStep >= 5 ? ' disabled' : '') + '>🔓 解鎖下一步（Space）</button>' +
              '<button type="button" class="ux-mini-btn" data-ux-act="calc-expand" data-sys="' + key + '">全部展開</button>' +
              '<button type="button" class="ux-mini-btn" data-ux-act="calc-reset" data-sys="' + key + '">重設</button>' +
            '</div>' +
          '</div>' +
          '<div class="ux-calc-steps">' + stepsHtml + '</div>' +
          (mach.unlockedStep >= 5 ? '<div class="ux-calc-final-ans">✅ <strong>最終核定解答：</strong>' + esc(calc.answerSummary) + '</div>' : '') +
        '</div>' +

        '<!-- 模組 4：情境分析應用（1 工廠情境 ＋ 3 連貫子題） -->' +
        '<div class="ux-module-box">' +
          '<h4 class="ux-mod-title">模組 4｜情境分析應用（1 工廠情境 ＋ 3 連貫子題）</h4>' +
          '<div class="ux-scen-story">' + esc(u.scenario.story) + '</div>' +
          '<div class="ux-scen-list">' + scenHtml + '</div>' +
        '</div>' +
      '</div>';

    applySemanticHighlight(rootEl);
  }

  // ==================== 12. Slide-Over Quiz Drawer, 10-Min Pre-Exam Sprint & Clone Quiz ====================

  function getQuestionPoolAll() {
    if (window.IPMVP_CACHE && Array.isArray(window.IPMVP_CACHE.ALL) && window.IPMVP_CACHE.ALL.length) {
      return window.IPMVP_CACHE.ALL;
    }
    if (Array.isArray(window.IPMVP_QUESTIONS) && window.IPMVP_QUESTIONS.length) {
      return window.IPMVP_QUESTIONS;
    }
    // Fallback to built-in 15 scenario questions so offline/empty bundle still works smoothly
    var fallback = [];
    Object.keys(FIVE_UTILITIES_DATA).forEach(function (k) {
      var u = FIVE_UTILITIES_DATA[k];
      u.scenario.questions.forEach(function (sq, idx) {
        fallback.push({
          id: 'UTIL_' + k.toUpperCase() + '_' + (idx + 1),
          unit: 'L2_Sys',
          q: sq.q,
          opts: sq.opts,
          ans: sq.ans,
          exp: sq.rightBasis + '\n考官陷阱：' + sq.wrongBasis,
          radar: sq.radar,
          statuteId: sq.statuteId
        });
      });
    });
    return fallback;
  }

  function shuffleArr(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function extractRadarFromExp(qObj) {
    if (qObj.radar) return qObj.radar;
    var exp = String(qObj.exp || qObj.explanation || '');
    var first = exp.split(/[。\n]/)[0] || '';
    return first.slice(0, 48) || '鎖定量測邊界、獨立變數與 ASHRAE 14 / 深度節能門檻';
  }

  function normalizeQuestionItem(raw) {
    var opts = Array.isArray(raw.opts) ? raw.opts : [raw.optionA, raw.optionB, raw.optionC, raw.optionD].filter(Boolean);
    var ans = raw.ans || raw.answer || 'A';
    var exp = raw.exp || raw.explanation || '';
    var flagged = false;
    var tags = (STATE.noticesInfo && STATE.noticesInfo.flagged_question_tags) || [];
    var blob = String((raw.q || raw.question || '') + ' ' + exp);
    for (var i = 0; i < tags.length; i++) {
      if (tags[i] && blob.indexOf(tags[i]) !== -1) { flagged = true; break; }
    }
    return {
      id: raw.id || ('Q_' + Math.random().toString(36).slice(2, 7)),
      unit: raw.unit || 'L1_Core',
      q: raw.q || raw.question || '',
      opts: opts,
      ans: ans,
      exp: exp,
      radar: extractRadarFromExp(raw),
      statuteId: raw.statuteId || 'stat-ashrae14',
      lawUpdated: flagged
    };
  }

  function openSlideOverQuiz(title, rawItems, isSprint) {
    var items = (rawItems || []).map(normalizeQuestionItem);
    if (!items.length) {
      showToast('目前無符合條件之題目');
      return;
    }
    STATE.drawer = {
      open: true,
      title: title,
      items: items,
      idx: 0,
      answers: {},
      isSprint: !!isSprint
    };
    renderSlideOverDrawer();
    var bd = document.getElementById('ux-drawer-backdrop');
    var dr = document.getElementById('ux-quiz-drawer');
    if (bd) bd.classList.add('open');
    if (dr) {
      dr.classList.add('open');
      dr.setAttribute('aria-hidden', 'false');
    }
  }

  function closeSlideOverQuiz() {
    STATE.drawer.open = false;
    var bd = document.getElementById('ux-drawer-backdrop');
    var dr = document.getElementById('ux-quiz-drawer');
    if (bd) bd.classList.remove('open');
    if (dr) {
      dr.classList.remove('open');
      dr.setAttribute('aria-hidden', 'true');
    }
  }

  function openUnitMicroQuiz(unitId) {
    var all = getQuestionPoolAll();
    var unitItems = all.filter(function (q) { return q.unit === unitId; });
    var pool = unitItems.length >= 3 ? unitItems : all;
    openSlideOverQuiz('🎯 滑出微測驗（' + (unitId || '綜合') + '・3 題不中斷閱讀）', shuffleArr(pool).slice(0, 3), false);
  }

  function startPreExamSprint30() {
    var all = getQuestionPoolAll();
    var st = getWrongStatsLocal();
    // Rank units by error rate and grab top 20% weak units + law-updated items
    var unitRates = {};
    all.forEach(function (q) {
      var u = q.unit || 'L1_Core';
      if (!unitRates[u]) unitRates[u] = { att: 0, wrg: 0 };
      if (st[q.id]) {
        unitRates[u].att += (st[q.id].attempts || 0);
        unitRates[u].wrg += (st[q.id].wrongs || 0);
      }
    });
    var sortedUnits = Object.keys(unitRates).sort(function (a, b) {
      var ra = unitRates[a].att ? unitRates[a].wrg / unitRates[a].att : 0;
      var rb = unitRates[b].att ? unitRates[b].wrg / unitRates[b].att : 0;
      return rb - ra;
    });
    var weakUnitCount = Math.max(1, Math.ceil(sortedUnits.length * 0.2));
    var weakUnits = sortedUnits.slice(0, weakUnitCount);

    var tags = (STATE.noticesInfo && STATE.noticesInfo.flagged_question_tags) || [];
    var prio = [];
    var rest = [];
    all.forEach(function (q) {
      var blob = String((q.q || '') + ' ' + (q.exp || ''));
      var isUpdated = tags.some(function (tg) { return tg && blob.indexOf(tg) !== -1; });
      var isWeak = weakUnits.indexOf(q.unit) !== -1 || (st[q.id] && st[q.id].wrongs > 0);
      if (isUpdated || isWeak) prio.push(q);
      else rest.push(q);
    });
    var selected = shuffleArr(prio).concat(shuffleArr(rest)).slice(0, 30);
    openSlideOverQuiz('⚡ 考前 10 分鐘衝刺（30 題：前 20% 弱點＋⚠️ 法規已更新）', selected, true);
  }

  function openSpacedRepetitionReview() {
    var all = getQuestionPoolAll();
    var now = Date.now();
    var dueIds = Object.keys(STATE.srPool).filter(function (k) {
      var r = STATE.srPool[k];
      return r && !r.cleared && (r.nextReviewAt || 0) <= now + 86400000;
    });
    var items = [];
    dueIds.forEach(function (id) {
      var found = all.find(function (q) { return q.id === id; });
      if (found) items.push(found);
    });
    if (!items.length) {
      showToast('🎉 目前間隔複習池無到期錯題！已自動開啟 3 題精選保溫測驗');
      openUnitMicroQuiz(STATE.readUnits[STATE.readUnits.length - 1] || 'L1_Core');
      return;
    }
    openSlideOverQuiz('🔁 間隔複習池（1d➔3d➔7d➔21d｜連對 2 次消除紅警）', items.slice(0, 15), false);
  }

  function openCloneQuestionForUtility(sysKey) {
    var v = generateWhatIfVariant(sysKey, Date.now());
    openSlideOverQuiz('🎲 本地規則 1 題即時變形驗算（零 API）', [v.cloneQuiz], false);
  }

  function renderSlideOverDrawer() {
    var titleEl = document.getElementById('ux-drawer-title');
    var bodyEl = document.getElementById('ux-drawer-body');
    var footEl = document.getElementById('ux-drawer-foot');
    if (!bodyEl) return;

    var d = STATE.drawer;
    var item = d.items[d.idx];
    if (!item) return;
    if (titleEl) titleEl.textContent = d.title + '（' + (d.idx + 1) + '/' + d.items.length + '）';

    var chosen = d.answers[item.id];
    var isCorrect = chosen === item.ans;
    var letters = ['A', 'B', 'C', 'D'];
    var optsHtml = item.opts.map(function (txt, oi) {
      var L = letters[oi];
      var cls = 'ux-q-opt';
      var trapHtml = '';
      if (chosen) {
        if (L === item.ans) cls += ' correct';
        else if (L === chosen && L !== item.ans) cls += ' wrong';
        if (L !== item.ans) {
          trapHtml = ' <span class="ux-trap-pill">' + esc(classifyDistractorTrap(txt)) + '</span>';
        }
      }
      return '<button type="button" class="' + cls + '" data-ux-act="drawer-pick" data-ans="' + L + '">(' + L + ') ' + esc(txt) + trapHtml + '</button>';
    }).join('');

    var diagHtml = '';
    if (chosen) {
      var trapTag = classifyDistractorTrap(item.exp || item.q);
      var errBtns = ERROR_REASON_TAGS.map(function (rt) {
        var active = (STATE.srPool[item.id] && STATE.srPool[item.id].reasonTag === rt) ? ' active' : '';
        return '<button type="button" class="ux-err-tag' + active + '" data-ux-act="tag-reason" data-qid="' + esc(item.id) + '" data-reason="' + esc(rt) + '">' + esc(rt) + '</button>';
      }).join('');
      var srInfo = STATE.srPool[item.id];
      var srBadge = srInfo
        ? (srInfo.cleared ? '🟢 已連對 2 次，紅警解除' : '🔴 間隔複習中（連對 ' + srInfo.consecutiveCorrect + '/2 次消警）')
        : '';

      diagHtml =
        '<div class="ux-diag-panel">' +
          '<div class="ux-radar-banner">⚡ <strong>3 秒破題關鍵雷達：</strong>' + esc(item.radar) + '</div>' +
          '<div class="ux-contrast-grid">' +
            '<div class="ux-contrast-red"><strong>❌ 考官干擾陷阱（' + esc(trapTag) + '）</strong><p>' + (isCorrect ? '您已成功避開考官常見干擾項！' : '您選擇了 (' + esc(chosen) + ')，請留意題幹否定詞、單位換算或邊界條件。') + '</p></div>' +
            '<div class="ux-contrast-green"><strong>✅ 正確答案 (' + esc(item.ans) + ') 與法規依據</strong><p>' + esc(item.exp || item.radar) + '</p></div>' +
          '</div>' +
          (srBadge ? '<div style="font-size:0.82rem; font-weight:800; margin-top:6px; color:#0F172A;">' + srBadge + '</div>' : '') +
          (!isCorrect ? '<div class="ux-err-row"><span>🏷️ 錯因速標：</span>' + errBtns + '</div>' : '') +
          '<div class="ux-card-footer">' +
            '<button type="button" class="ux-xref-pill law" data-ux-act="open-statute" data-statute="' + esc(item.statuteId) + '">📜 原地查看法條卡</button>' +
            '<button type="button" class="ux-xref-pill calc" data-ux-act="open-clone" data-sys="' + esc(STATE.activeUtility) + '">🎲 練 1 題變形題</button>' +
            '<button type="button" class="ux-xref-pill md" data-ux-act="export-md-card" data-title="' + esc(item.id + ' 錯題診斷') + '" data-unit="' + esc(item.unit) + '" data-radar="' + esc(item.radar) + '" data-basis="' + esc(item.exp) + '">📋 Obsidian</button>' +
            '<button type="button" class="ux-xref-pill tts" data-ux-act="speak-clean" data-text="' + esc('正確答案 ' + item.ans + '。' + item.radar + '。' + (item.exp || '').slice(0, 140)) + '">🔊 朗讀</button>' +
          '</div>' +
        '</div>';
    }

    bodyEl.innerHTML =
      '<div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; margin-bottom:8px;">' +
        '<span class="ux-scen-badge">' + esc(item.id) + '｜' + esc(item.unit) + '</span>' +
        (item.lawUpdated ? '<span class="ux-law-warn-pill">⚠️ 法規已更新，待重審</span>' : '') +
      '</div>' +
      '<p class="ux-scen-stem">' + esc(item.q) + '</p>' +
      '<div class="ux-q-opts">' + optsHtml + '</div>' +
      diagHtml;

    if (footEl) {
      footEl.innerHTML =
        '<button type="button" class="ux-mini-btn" data-ux-act="drawer-prev"' + (d.idx <= 0 ? ' disabled' : '') + '>◀ 上一題</button>' +
        '<span style="font-size:0.84rem; font-weight:800; color:#334155;">按鍵盤 1–4 快速選答</span>' +
        '<button type="button" class="ux-mini-btn active" data-ux-act="drawer-next"' + (d.idx >= d.items.length - 1 ? ' disabled' : '') + '>下一題 ▶</button>';
    }

    applySemanticHighlight(bodyEl);
  }

  // ==================== 13. Gear Modal (API Key Auto-Lock/Burn + 250ms Debounced 20-Item Search) ====================

  function openGearModal() {
    var m = document.getElementById('ux-gear-modal');
    if (!m) return;
    touchApiKeyActivity();
    updateApiKeyStatusUi();
    var gasInp = document.getElementById('ux-gas-url-input');
    if (gasInp) {
      try { gasInp.value = localStorage.getItem('ipmvp_gas_sync_url') || ''; } catch (e) {}
    }
    var audioChk = document.getElementById('ux-audio-toggle');
    if (audioChk) audioChk.checked = isAudioModeEnabled();
    renderGearSearchResults();
    m.classList.add('open');
    m.setAttribute('aria-hidden', 'false');
  }

  function closeGearModal() {
    var m = document.getElementById('ux-gear-modal');
    if (!m) return;
    m.classList.remove('open');
    m.setAttribute('aria-hidden', 'true');
  }

  function renderGearSearchResults() {
    var listEl = document.getElementById('ux-gear-search-results');
    var pagerEl = document.getElementById('ux-gear-search-pager');
    var cntEl = document.getElementById('ux-gear-search-count');
    if (!listEl) return;

    var q = (STATE.gearSearch.query || '').trim().toLowerCase();
    var allQ = getQuestionPoolAll();
    var allG = Array.isArray(window.IPMVP_GLOSSARY) ? window.IPMVP_GLOSSARY : [];
    var combined = [];

    allQ.forEach(function (item) {
      var text = String((item.id || '') + ' ' + (item.unit || '') + ' ' + (item.q || '') + ' ' + (item.exp || '')).toLowerCase();
      if (!q || text.indexOf(q) !== -1) {
        combined.push({ kind: '題庫', id: item.id, unit: item.unit, title: item.q || '', raw: item });
      }
    });
    allG.forEach(function (g) {
      var text = String((g.term_zh || '') + ' ' + (g.term_en || '') + ' ' + (g.analogy_definition || '')).toLowerCase();
      if (!q || text.indexOf(q) !== -1) {
        combined.push({ kind: '詞條', id: g.id, unit: g.category || '百科', title: (g.term_zh || '') + ' — ' + (g.analogy_definition || '') });
      }
    });

    var pageSize = 20;
    var totalPages = Math.max(1, Math.ceil(combined.length / pageSize));
    if (STATE.gearSearch.page > totalPages) STATE.gearSearch.page = totalPages;
    var start = (STATE.gearSearch.page - 1) * pageSize;
    var slice = combined.slice(start, start + pageSize);

    if (cntEl) cntEl.textContent = '共 ' + combined.length + ' 筆（每頁 20 筆）';
    if (!slice.length) {
      listEl.innerHTML = '<div style="padding:12px; text-align:center; color:#64748B;">查無符合關鍵字項目</div>';
    } else {
      listEl.innerHTML = slice.map(function (row) {
        return '<div class="ux-search-row">' +
          '<span class="ux-search-kind">' + esc(row.kind) + '</span>' +
          '<div class="ux-search-text"><strong>' + esc(row.id) + '</strong> ' + esc(row.title.slice(0, 90)) + '</div>' +
          (row.kind === '題庫'
            ? '<button type="button" class="ux-mini-btn" data-ux-act="open-single-q" data-qid="' + esc(row.id) + '">練習</button>'
            : '') +
        '</div>';
      }).join('');
    }
    if (pagerEl) {
      pagerEl.innerHTML =
        '<button type="button" class="ux-mini-btn" data-ux-act="gear-pg" data-pg="' + (STATE.gearSearch.page - 1) + '"' + (STATE.gearSearch.page <= 1 ? ' disabled' : '') + '>上一頁</button>' +
        '<span style="font-size:0.82rem; font-weight:800;">第 ' + STATE.gearSearch.page + ' / ' + totalPages + ' 頁</span>' +
        '<button type="button" class="ux-mini-btn" data-ux-act="gear-pg" data-pg="' + (STATE.gearSearch.page + 1) + '"' + (STATE.gearSearch.page >= totalPages ? ' disabled' : '') + '>下一頁</button>';
    }
  }

  // ==================== 14. In-Place Statute Popover ====================

  function openStatutePopover(statuteId) {
    var st = STATUTE_MAP[statuteId] || STATUTORY_FOUR_PART_CARDS[0];
    var pop = document.getElementById('ux-statute-popover');
    if (!pop) return;
    var body = document.getElementById('ux-statute-popover-body');
    if (body) {
      body.innerHTML =
        '<article class="reg-4part-card" style="margin:0;">' +
          '<div class="reg-b1-source">📜 ' + esc(st.source) + '</div>' +
          '<div class="reg-b2-target"><strong>🎯 適用對象與門檻：</strong>' + esc(st.target) + '</div>' +
          '<div class="reg-b3-duty"><strong>📋 法定義務與時限：</strong>' + esc(st.duty) + '</div>' +
          '<div class="reg-b4-penalty"><strong>🚨 罰則／驗證退件紅線：</strong>' + esc(st.penalty) + '</div>' +
        '</article>';
      applySemanticHighlight(body);
    }
    pop.classList.add('open');
    pop.setAttribute('aria-hidden', 'false');
  }

  function closeStatutePopover() {
    var pop = document.getElementById('ux-statute-popover');
    if (!pop) return;
    pop.classList.remove('open');
    pop.setAttribute('aria-hidden', 'true');
  }

  // ==================== 15. Hook Existing Navigation & Quiz Safely (Non-Destructive) ====================

  function hookExistingFunctionsSafely() {
    // Non-destructively observe selectSubTopic & renderSysDiagram without altering their logic
    if (typeof window.selectSubTopic === 'function' && !window.selectSubTopic._uxWrapped) {
      var origSelectSub = window.selectSubTopic;
      var wrappedSub = function (subId) {
        var ret = origSelectSub.apply(this, arguments);
        try { markUnitRead(subId); } catch (e) {}
        return ret;
      };
      wrappedSub._uxWrapped = true;
      window.selectSubTopic = wrappedSub;
    }

    if (typeof window.renderSysDiagram === 'function' && !window.renderSysDiagram._uxWrapped) {
      var origSys = window.renderSysDiagram;
      var wrappedSys = function (sysKey) {
        var ret = origSys.apply(this, arguments);
        try { renderFiveUtilitiesPanel(sysKey); } catch (e) {}
        return ret;
      };
      wrappedSys._uxWrapped = true;
      window.renderSysDiagram = wrappedSys;
    }

    // Observe existing quiz clicks inside #active-viewport for wrong-answer audio cue & SR enrollment
    var vp = document.getElementById('active-viewport');
    if (vp && !vp._uxAudioHooked) {
      vp._uxAudioHooked = true;
      vp.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('[data-act="pick-ans"]') : null;
        if (!btn) return;
        var qid = btn.getAttribute('data-qid');
        var letter = btn.getAttribute('data-ans');
        var qObj = getQuestionPoolAll().find(function (x) { return x.id === qid; });
        if (!qObj) return;
        var ok = letter === (qObj.ans || qObj.answer);
        if (!ok) {
          STATE.srPool[qid] = scheduleSpacedRepetition(STATE.srPool[qid], false, Date.now());
          saveLocalUxState();
          speakWrongAnswerCue('正確答案 ' + (qObj.ans || qObj.answer), extractRadarFromExp(qObj), String(qObj.exp || '').slice(0, 120));
        } else if (STATE.srPool[qid]) {
          STATE.srPool[qid] = scheduleSpacedRepetition(STATE.srPool[qid], true, Date.now());
          saveLocalUxState();
        }
        updateMicroDashboard();
      });
    }
  }

  function navigateAdjacentSubTopic(delta) {
    var cur = STATE.readUnits[STATE.readUnits.length - 1] || 'L1_Core';
    var activeBtn = document.querySelector('#tree-l2-row .tree-l2-btn.active');
    if (activeBtn && activeBtn.getAttribute('data-sub')) {
      cur = activeBtn.getAttribute('data-sub');
    }
    var idx = SUB_TOPIC_ORDER.indexOf(cur);
    if (idx === -1) idx = 0;
    var nextIdx = (idx + delta + SUB_TOPIC_ORDER.length) % SUB_TOPIC_ORDER.length;
    if (typeof window.selectSubTopic === 'function') {
      window.selectSubTopic(SUB_TOPIC_ORDER[nextIdx]);
    }
  }

  // ==================== 16. Single Parent Event Delegation + Keyboard Shortcuts ====================

  function bindGlobalEvents() {
    var searchTimer = null;

    document.addEventListener('click', function (ev) {
      touchApiKeyActivity();
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-ux-act]') : null;
      if (!btn) return;
      var act = btn.getAttribute('data-ux-act');

      if (act === 'open-gear') {
        openGearModal();
      } else if (act === 'close-gear') {
        closeGearModal();
      } else if (act === 'set-reading-mode') {
        STATE.readingMode = btn.getAttribute('data-mode') === 'full' ? 'full' : 'compact';
        applyReadingMode();
        saveLocalUxState();
      } else if (act === 'save-api-key') {
        var inp = document.getElementById('ux-gemini-key-input');
        var val = inp ? inp.value.trim() : '';
        if (val) {
          try { localStorage.setItem('gemini_api_key', val); } catch (e) {}
          STATE.apiKeyLocked = false;
          STATE.apiKeyLastActive = Date.now();
          inp.value = '';
          updateApiKeyStatusUi();
          showToast('🔐 金鑰已安全存於本機，15 分鐘無操作自動上鎖');
        }
      } else if (act === 'burn-api-key') {
        burnGeminiApiKey();
      } else if (act === 'save-gas-sync') {
        var gInp = document.getElementById('ux-gas-url-input');
        if (gInp) {
          try { localStorage.setItem('ipmvp_gas_sync_url', gInp.value.trim()); } catch (e) {}
        }
        syncWithGas();
      } else if (act === 'clear-idb') {
        idbClearAll().then(function () {
          showToast('🧹 已清除 IndexedDB 離線快取並重置版本戳');
        });
      } else if (act === 'select-utility') {
        var sKey = btn.getAttribute('data-sys') || 'chiller';
        if (typeof window.renderSysDiagram === 'function') window.renderSysDiagram(sKey);
        else renderFiveUtilitiesPanel(sKey);
      } else if (act === 'jump-calc') {
        var targetSys = btn.getAttribute('data-sys') || 'chiller';
        if (typeof window.selectSubTopic === 'function') window.selectSubTopic('L2_Sys');
        if (typeof window.renderSysDiagram === 'function') window.renderSysDiagram(targetSys);
        else renderFiveUtilitiesPanel(targetSys);
        setTimeout(function () {
          var box = document.getElementById('ux-calc-engine-box');
          if (box && box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      } else if (act === 'scroll-to-calc') {
        var cBox = document.getElementById('ux-calc-engine-box');
        if (cBox && cBox.scrollIntoView) cBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (act === 'calc-mode') {
        var cs = btn.getAttribute('data-sys') || STATE.activeUtility;
        var cm = btn.getAttribute('data-mode') || 'practice';
        ensureUtilityState(cs);
        STATE.calcMachines[cs] = calcStepSetMode(STATE.calcMachines[cs], cm);
        renderFiveUtilitiesPanel(cs);
      } else if (act === 'calc-next') {
        var cn = btn.getAttribute('data-sys') || STATE.activeUtility;
        ensureUtilityState(cn);
        STATE.calcMachines[cn] = calcStepNext(STATE.calcMachines[cn]);
        renderFiveUtilitiesPanel(cn);
      } else if (act === 'calc-expand') {
        var ce = btn.getAttribute('data-sys') || STATE.activeUtility;
        ensureUtilityState(ce);
        STATE.calcMachines[ce] = calcStepExpandAll(STATE.calcMachines[ce]);
        renderFiveUtilitiesPanel(ce);
      } else if (act === 'calc-reset') {
        var cr = btn.getAttribute('data-sys') || STATE.activeUtility;
        ensureUtilityState(cr);
        STATE.calcMachines[cr] = calcStepReset(STATE.calcMachines[cr]);
        renderFiveUtilitiesPanel(cr);
      } else if (act === 'calc-whatif') {
        var cw = btn.getAttribute('data-sys') || STATE.activeUtility;
        STATE.calcVariants[cw] = generateWhatIfVariant(cw, Date.now());
        STATE.calcMachines[cw] = createCalcStepStateMachine(5, 'practice');
        renderFiveUtilitiesPanel(cw);
        showToast('🎲 已重新產生本地規則 What-If 變形題（零 API 呼叫）！');
      } else if (act === 'answer-scen') {
        var aSys = btn.getAttribute('data-sys') || STATE.activeUtility;
        var qi = Number(btn.getAttribute('data-qi') || 0);
        var ansL = btn.getAttribute('data-ans') || 'A';
        var sq = FIVE_UTILITIES_DATA[aSys].scenario.questions[qi];
        if (!sq) return;
        var qKey = aSys + '_q' + qi;
        STATE.scenarioAnswers[qKey] = ansL;
        var isOk = ansL === sq.ans;
        recordGlobalStat(qKey, 'L2_Sys', isOk, { q: sq.q, unit: 'L2_Sys' });
        if (!isOk) {
          STATE.calcMachines[aSys] = calcStepSetMode(STATE.calcMachines[aSys] || createCalcStepStateMachine(5), 'wrong');
          speakWrongAnswerCue('正確答案 ' + sq.ans, sq.radar, sq.rightBasis);
        }
        renderFiveUtilitiesPanel(aSys);
      } else if (act === 'open-statute') {
        openStatutePopover(btn.getAttribute('data-statute'));
      } else if (act === 'close-statute') {
        closeStatutePopover();
      } else if (act === 'open-clone') {
        openCloneQuestionForUtility(btn.getAttribute('data-sys') || STATE.activeUtility);
      } else if (act === 'open-drawer-unit') {
        openUnitMicroQuiz(btn.getAttribute('data-unit') || 'L1_Core');
      } else if (act === 'close-drawer') {
        closeSlideOverQuiz();
      } else if (act === 'drawer-pick') {
        var dItem = STATE.drawer.items[STATE.drawer.idx];
        if (!dItem) return;
        var chosenL = btn.getAttribute('data-ans');
        STATE.drawer.answers[dItem.id] = chosenL;
        var okD = chosenL === dItem.ans;
        recordGlobalStat(dItem.id, dItem.unit, okD, { q: dItem.q, unit: dItem.unit });
        if (!okD) {
          speakWrongAnswerCue('正確答案 ' + dItem.ans, dItem.radar, String(dItem.exp || '').slice(0, 140));
        }
        renderSlideOverDrawer();
      } else if (act === 'drawer-prev') {
        if (STATE.drawer.idx > 0) { STATE.drawer.idx -= 1; renderSlideOverDrawer(); }
      } else if (act === 'drawer-next') {
        if (STATE.drawer.idx < STATE.drawer.items.length - 1) { STATE.drawer.idx += 1; renderSlideOverDrawer(); }
      } else if (act === 'start-sprint30') {
        startPreExamSprint30();
      } else if (act === 'open-sr-pool') {
        openSpacedRepetitionReview();
      } else if (act === 'tag-reason') {
        var rQid = btn.getAttribute('data-qid');
        var reason = btn.getAttribute('data-reason');
        if (rQid) {
          if (!STATE.srPool[rQid]) STATE.srPool[rQid] = scheduleSpacedRepetition(null, false, Date.now());
          STATE.srPool[rQid].reasonTag = reason;
          saveLocalUxState();
          if (STATE.drawer.open) renderSlideOverDrawer();
          else renderFiveUtilitiesPanel(STATE.activeUtility);
          showToast('🏷️ 已標記錯因：' + reason);
        }
      } else if (act === 'export-md-card') {
        var md = formatObsidianMarkdown({
          title: btn.getAttribute('data-title') || 'IPMVP 考點筆記',
          unit: btn.getAttribute('data-unit') || 'IPMVP',
          radar: btn.getAttribute('data-radar') || '',
          wrongSide: btn.getAttribute('data-wrong') || '',
          rightSide: btn.getAttribute('data-basis') || ''
        });
        copyToClipboard(md, '📋 已複製 Obsidian 7-主題/5-層級 YAML Markdown！');
      } else if (act === 'speak-clean') {
        speakPure(btn.getAttribute('data-text') || '');
      } else if (act === 'close-brake') {
        var br = document.getElementById('ux-brake-toast');
        if (br) { clearInterval(br._timer); br.classList.remove('open'); }
      } else if (act === 'gear-pg') {
        var np = Number(btn.getAttribute('data-pg') || 1);
        STATE.gearSearch.page = Math.max(1, np);
        renderGearSearchResults();
      } else if (act === 'open-single-q') {
        var targetId = btn.getAttribute('data-qid');
        var foundQ = getQuestionPoolAll().find(function (x) { return x.id === targetId; });
        closeGearModal();
        if (foundQ) openSlideOverQuiz('🔎 搜尋直達練習', [foundQ], false);
      } else if (act === 'mob-prev') {
        navigateAdjacentSubTopic(-1);
      } else if (act === 'mob-next') {
        navigateAdjacentSubTopic(1);
      } else if (act === 'mob-unlock') {
        ensureUtilityState(STATE.activeUtility);
        STATE.calcMachines[STATE.activeUtility] = calcStepNext(STATE.calcMachines[STATE.activeUtility]);
        renderFiveUtilitiesPanel(STATE.activeUtility);
        var cbox = document.getElementById('ux-calc-engine-box');
        if (cbox && cbox.offsetParent !== null) {
          cbox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          showToast('🔓 已解鎖下一步（切至 L2_Sys 五大系統可檢視 5 步計算）');
        }
      } else if (act === 'mob-font') {
        STATE.fontLarge = !STATE.fontLarge;
        applyFontScale();
        saveLocalUxState();
      } else if (act === 'mob-quiz') {
        var actBtn = document.querySelector('#tree-l2-row .tree-l2-btn.active');
        var curSub = (actBtn && actBtn.getAttribute('data-sub')) || 'L1_Core';
        openUnitMicroQuiz(curSub);
      } else if (act === 'mob-copy-md') {
        var bc = document.getElementById('tree-breadcrumb');
        var curTitle = bc ? bc.textContent.trim() : 'IPMVP 實戰學習筆記';
        var uInfo = FIVE_UTILITIES_DATA[STATE.activeUtility];
        var mdQuick = formatObsidianMarkdown({
          title: curTitle,
          unit: STATE.activeUtility,
          radar: uInfo ? uInfo.conceptSummary : '',
          rightSide: uInfo ? uInfo.contrastRight : ''
        });
        copyToClipboard(mdQuick, '📋 已複製目前單元 Obsidian Markdown！');
      }
    });

    // 250ms debounced search inside Gear Modal + audio toggle
    document.addEventListener('input', function (ev) {
      touchApiKeyActivity();
      if (ev.target && ev.target.id === 'ux-gear-search-input') {
        clearTimeout(searchTimer);
        var val = ev.target.value;
        searchTimer = setTimeout(function () {
          STATE.gearSearch.query = val;
          STATE.gearSearch.page = 1;
          renderGearSearchResults();
        }, 250);
      }
    });

    document.addEventListener('change', function (ev) {
      if (ev.target && ev.target.id === 'ux-audio-toggle') {
        setAudioModeEnabled(ev.target.checked);
        showToast(ev.target.checked ? '🔊 錯題自動語音提示：已開啟' : '🔇 錯題自動語音提示：已關閉');
      }
    });

    // Laptop keyboard shortcuts: ArrowLeft/Right, Space (unlock step), 1-4 (quiz option)
    document.addEventListener('keydown', function (ev) {
      touchApiKeyActivity();
      var tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (ev.key === 'Escape') {
        closeGearModal();
        closeSlideOverQuiz();
        closeStatutePopover();
        return;
      }

      if (STATE.drawer.open && ['1', '2', '3', '4'].indexOf(ev.key) !== -1) {
        var L = ['A', 'B', 'C', 'D'][Number(ev.key) - 1];
        var pickBtn = document.querySelector('#ux-drawer-body [data-ux-act="drawer-pick"][data-ans="' + L + '"]');
        if (pickBtn) { ev.preventDefault(); pickBtn.click(); }
        return;
      }

      if (!STATE.drawer.open && ev.key === 'ArrowLeft') {
        ev.preventDefault();
        navigateAdjacentSubTopic(-1);
      } else if (!STATE.drawer.open && ev.key === 'ArrowRight') {
        ev.preventDefault();
        navigateAdjacentSubTopic(1);
      } else if (!STATE.drawer.open && ev.code === 'Space') {
        var calcBox = document.getElementById('ux-calc-engine-box');
        if (calcBox && calcBox.offsetParent !== null && tag !== 'BUTTON') {
          ev.preventDefault();
          ensureUtilityState(STATE.activeUtility);
          STATE.calcMachines[STATE.activeUtility] = calcStepNext(STATE.calcMachines[STATE.activeUtility]);
          renderFiveUtilitiesPanel(STATE.activeUtility);
        }
      }
    });
  }

  // ==================== 17. Bootstrap ====================

  function boot() {
    loadLocalUxState();
    applyReadingMode();
    applyFontScale();
    hookExistingFunctionsSafely();
    renderConditionMatrixSection();
    renderFiveUtilitiesPanel('chiller');
    updateMicroDashboard();
    updateApiKeyStatusUi();
    bindGlobalEvents();
    initOfflineAndNotices();

    // Check API key idle auto-lock every 30s
    STATE.apiKeyTimerId = setInterval(checkApiKeyIdleLock, 30000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
