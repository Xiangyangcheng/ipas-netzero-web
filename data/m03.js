/* ipas-netzero-web 題庫分片 M03 */
(function (root) {
  'use strict';
  var payload = {
    moduleId: 'M03',
    bankVersion: '2026.12.18-v1',
    questions: [
      { id: 'IPMVP-1', moduleId: 'M03', questionType: 'single', difficulty: 'medium', track: 'IPMVP', subject: '考科一', unit: 'MODULE 03｜IPMVP 邊界', question: '某半導體廠將冰水主機由定頻改為變頻，且產能每月隨訂單大幅波動，其他空調箱亦預計半年後改造。欲單獨驗證冰水主機節能量並排除干擾，依 IPMVP 應優先選用哪一選項？', options: { A: '選項 A：關鍵參數部分量測隔離法', B: '選項 B：全參數部分量測隔離法（連續量測電功率與熱焓流量）', C: '選項 C：全廠設施法（直接比對總電表）', D: '選項 D：僅以銘牌額定效率差值估算' }, answer: 'B', explanation: '當設備負載與功率皆隨時間變動，且須與其他未來改造隔離時，應採用選項 B 全參數部分量測隔離法。' },
      { id: 'IPMVP-2', moduleId: 'M03', questionType: 'single', difficulty: 'medium', track: 'IPMVP', subject: '考科一', unit: 'MODULE 03｜照明節能換算', question: '某廠將 500 盞每日運轉 12 小時、全年 300 天之傳統燈具（實測 42 W）汰換為 18 W LED，電力排碳係數為 0.474 kgCO₂e/kWh，則年節電量與年減碳量分別為何？', options: { A: '年節電 43,200 kWh；年減碳 20.48 tCO₂e', B: '年節電 39,600 kWh；年減碳 18.77 tCO₂e', C: '年節電 32,400 kWh；年減碳 15.36 tCO₂e', D: '年節電 52,560 kWh；年減碳 24.91 tCO₂e' }, answer: 'A', explanation: '年節電 = 500 × (0.042 - 0.018) × (12 × 300) = 43,200 kWh；年減碳 = 43,200 × 0.474 ÷ 1,000 = 20.48 tCO₂e。' },
      { id: 'IPMVP-4', moduleId: 'M03', questionType: 'single', difficulty: 'medium', track: 'IPMVP', subject: '考科一', unit: 'MODULE 03｜校正模擬法', question: '某新建綠建築於設計階段欲申請近零碳建築（BERS 1+級），因欠缺改善前實體建築歷史用電基線數據，依 IPMVP 最適合採用哪一選項？', options: { A: '選項 A：關鍵參數部分量測隔離法', B: '選項 B：全參數部分量測隔離法', C: '選項 C：全廠設施電表迴歸法', D: '選項 D：校正模擬法（Calibrated Simulation）' }, answer: 'D', explanation: '缺乏實體歷史基線數據（如新建建築設計階段），應採用選項 D 校正模擬法建立能耗模型。' }
    ]
  };
  if (typeof root.__IPAS_REGISTER_SHARD__ === 'function') {
    root.__IPAS_REGISTER_SHARD__(payload.moduleId, payload.questions, payload.bankVersion);
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = payload;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
