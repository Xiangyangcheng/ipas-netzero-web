/* ipas-netzero-web 題庫分片 M10 */
(function (root) {
  'use strict';
  var payload = {
    moduleId: 'M10',
    bankVersion: '2026.12.18-v1',
    questions: [
      { id: 'Q-M10', moduleId: 'M10', questionType: 'single', difficulty: 'medium', subject: '考科二', unit: 'MODULE 10｜內部碳定價', question: '企業在評估高效率馬達或餘熱回收投資案時，於財務模型中加入每公噸 1,500 元的「影子碳價（Shadow Carbon Price）」，其主要管理目的為何？', options: { A: '實際向政府多繳納該筆金額的稅賦', B: '將未來潛在碳成本內部化，提高低碳投資案之 NPV 與投資排序優先度', C: '作為員工年終獎金發放唯一標準', D: '直接抵扣歐盟 CBAM 憑證費用' }, answer: 'B', explanation: '影子碳價不涉及實際現金流出，而是用於投資決策評估中將碳風險貨幣化，引導資金流向低碳方案。' }
    ]
  };
  if (typeof root.__IPAS_REGISTER_SHARD__ === 'function') {
    root.__IPAS_REGISTER_SHARD__(payload.moduleId, payload.questions, payload.bankVersion);
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = payload;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
