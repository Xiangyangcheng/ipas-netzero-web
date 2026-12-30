/* ipas-netzero-web 題庫分片 M04 */
(function (root) {
  'use strict';
  var payload = {
    moduleId: 'M04',
    bankVersion: '2026.12.18-v1',
    questions: [
      { id: 'IPMVP-3', moduleId: 'M04', questionType: 'single', difficulty: 'medium', track: 'IPMVP', subject: '考科一', unit: 'MODULE 04｜ISO 50001 基線', question: '某商場採用 IPMVP 選項 C 建立能源基線迴歸式：E基準 = 120,000 + 450 × CDD（kWh/月）。若 7 月份 CDD 為 300，總電表實測為 215,000 kWh，則調整後基線與節電量為何？', options: { A: '調整後基線 255,000 kWh；節電量 40,000 kWh', B: '調整後基線 120,000 kWh；節電量 95,000 kWh', C: '調整後基線 235,000 kWh；節電量 20,000 kWh', D: '調整後基線 255,000 kWh；節電量 95,000 kWh' }, answer: 'A', explanation: 'E調整 = 120,000 + 450 × 300 = 255,000 kWh；節電量 = 255,000 - 215,000 = 40,000 kWh。' },
      { id: 'OF-12', moduleId: 'M04', questionType: 'single', difficulty: 'medium', subject: '考科一', unit: 'MODULE 04｜ISO 50001', question: '某企業導入 ISO 50001 能源管理系統，設定年度能源使用基準為 500 kWh。若當年度能源消耗量成功降低為 450 kWh，其年度能源節約百分比為何？', options: { A: '0%', B: '10%', C: '11%', D: '20%' }, answer: 'B', explanation: '能源節約百分比 = (500 - 450) ÷ 500 × 100% = 10%。' },
      { id: 'OF-25', moduleId: 'M04', questionType: 'single', difficulty: 'medium', subject: '考科一', unit: 'MODULE 04｜前瞻能源', question: '關於綠氫（Green Hydrogen）之定義與產製過程，下列敘述何者正確？', options: { A: '使用天然氣經蒸氣重組產生並排放二氧化碳', B: '使用核能發電進行電解水產製之氫氣', C: '使用 100% 再生能源電解水產生，過程近乎零碳排', D: '使用天然氣製氫並搭配碳捕集利用與封存技術' }, answer: 'C', explanation: '綠氫係指完全使用再生能源（如風電、光電）電解水產生之氫氣，生命週期近乎零碳排。' }
    ]
  };
  if (typeof root.__IPAS_REGISTER_SHARD__ === 'function') {
    root.__IPAS_REGISTER_SHARD__(payload.moduleId, payload.questions, payload.bankVersion);
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = payload;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
