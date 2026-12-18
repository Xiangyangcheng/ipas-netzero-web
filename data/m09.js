/* ipas-netzero-web 題庫分片 M09 */
(function (root) {
  'use strict';
  var payload = {
    moduleId: 'M09',
    bankVersion: '2026.12.18-v1',
    questions: [
      { id: 'Q-M09A', moduleId: 'M09', questionType: 'single', difficulty: 'medium', subject: '考科二', unit: 'MODULE 09｜ISO 14068-1', question: '依據 ISO 14068-1 碳中和國際標準，組織宣告「碳中和」之正確優先行動順序為何？', options: { A: '直接購買大量碳權抵換所有排放即可宣告', B: '盤查量化 → 優先執行自身減量 → 針對剩餘不可避免之排放才進行碳抵換', C: '僅需針對範疇一進行減量，範疇二與三可完全忽略', D: '先購買碳權再決定是否盤查' }, answer: 'B', explanation: 'ISO 14068-1 嚴格要求「先盤查、再實質減量，最後才針對剩餘排放使用高品質碳權抵換」。' },
      { id: 'Q-M09B', moduleId: 'M09', questionType: 'single', difficulty: 'medium', subject: '考科二', unit: 'MODULE 09｜IPMVP 調整', question: '依 IPMVP 基本節能量方程式，下列哪一項變動屬於必須執行「非常規調整（Non-Routine Adjustment）」之靜態因子變更？', options: { A: '夏季外氣溫度上升 2.5°C 導致空調負載增加', B: '既有產線隨訂單波動導致月產量變化 15%', C: '報告期內廠房擴建新增一條全自動塗裝產線並共用同一總電表', D: '照明汰換後冷氣主機因發熱減少而降低耗電' }, answer: 'C', explanation: '廠房面積擴建或新增產線屬於靜態因子變更，必須進行非常規調整（基線重設）；溫度與產量屬常規調整。' }
    ]
  };
  if (typeof root.__IPAS_REGISTER_SHARD__ === 'function') {
    root.__IPAS_REGISTER_SHARD__(payload.moduleId, payload.questions, payload.bankVersion);
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = payload;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
