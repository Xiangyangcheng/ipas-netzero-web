/* ipas-netzero-web 題庫分片 M06 */
(function (root) {
  'use strict';
  var payload = {
    moduleId: 'M06',
    bankVersion: '2026.12.18-v1',
    questions: [
      { id: 'OF-84', moduleId: 'M06', questionType: 'single', difficulty: 'medium', subject: '考科一', unit: 'MODULE 06｜綠電與範疇二', question: '依據 GHG Protocol 分類邏輯，企業透過簽訂 CPPA 企業購電合約或採購 T-REC 所降低之外購電力間接溫室氣體排放，係屬於哪一個溫室氣體範疇？', options: { A: '範疇二（Scope 2）：能源間接排放', B: '範疇一（Scope 1）：直接溫室氣體排放', C: '範疇三（Scope 3）：類別 1 購買商品', D: '範疇三（Scope 3）：類別 3 燃料活動' }, answer: 'A', explanation: '外購電力屬於範疇二能源間接排放，可透過市場基礎法認列 CPPA 與 T-REC 之減碳效益。' },
      { id: 'Q-M06', moduleId: 'M06', questionType: 'single', difficulty: 'medium', subject: '考科一', unit: 'MODULE 06｜雙重報導', question: '當企業外購電力同時採用「位置基礎法（Location-based）」與「市場基礎法（Market-based）」進行雙重報導時，外購 T-REC 再生能源憑證應反映於哪一種計算結果？', options: { A: '僅能反映於位置基礎法', B: '應反映於市場基礎法，位置基礎法仍須採電網平均排放係數', C: '兩種方法皆可直接扣除為零排放', D: '僅能計入範疇三類別 3' }, answer: 'B', explanation: 'GHG Protocol 規定位置基礎法一律採區域電網平均係數，契約與憑證減碳效益僅於市場基礎法中體現。' }
    ]
  };
  if (typeof root.__IPAS_REGISTER_SHARD__ === 'function') {
    root.__IPAS_REGISTER_SHARD__(payload.moduleId, payload.questions, payload.bankVersion);
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = payload;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
