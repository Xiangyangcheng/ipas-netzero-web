/* ipas-netzero-web 題庫分片 M05 */
(function (root) {
  'use strict';
  var payload = {
    moduleId: 'M05',
    bankVersion: '2026.12.18-v1',
    questions: [
      { id: 'Q-M05', moduleId: 'M05', questionType: 'single', difficulty: 'medium', subject: '考科一', unit: 'MODULE 05｜容量因數', question: '某廠於屋頂建置 500 kW 太陽光電系統，若該地區平均容量因數為 14%，則全年（以 8,760 小時計算）預估發電量約為多少 kWh？', options: { A: '613,200 kWh', B: '700,000 kWh', C: '438,000 kWh', D: '525,600 kWh' }, answer: 'A', explanation: '年發電量 = 500 kW × 8,760 h × 0.14 = 613,200 kWh。' }
    ]
  };
  if (typeof root.__IPAS_REGISTER_SHARD__ === 'function') {
    root.__IPAS_REGISTER_SHARD__(payload.moduleId, payload.questions, payload.bankVersion);
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = payload;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
