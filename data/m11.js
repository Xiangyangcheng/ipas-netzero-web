/* ipas-netzero-web 題庫分片 M11 */
(function (root) {
  'use strict';
  var payload = {
    moduleId: 'M11',
    bankVersion: '2026.12.18-v1',
    questions: [
      { id: 'Q-M11A', moduleId: 'M11', questionType: 'single', difficulty: 'medium', subject: '考科二', unit: 'MODULE 11｜ISO 14064-1 類別', question: 'ISO 14064-1:2018 將組織溫室氣體排放區分為類別 1 至類別 6，其中「輸入能源之間接溫室氣體排放（如外購電力、蒸汽）」屬於哪一類別？', options: { A: '類別 1', B: '類別 2', C: '類別 3', D: '類別 4' }, answer: 'B', explanation: 'ISO 14064-1:2018 類別 1 為直接排放，類別 2 為輸入能源間接排放，類別 3–6 為其他間接排放。' },
      { id: 'Q-M11B', moduleId: 'M11', questionType: 'single', difficulty: 'medium', subject: '考科二', unit: 'MODULE 11｜範疇三計算方法', question: '在量化範疇三「類別 1：購買的商品與服務」排放量時，若依數據精確度由高至低排列，下列何者排序正確？', options: { A: '支出法 > 平均數據法 > 供應商特定法', B: '供應商特定法 > 混合法 / 平均數據法 > 支出法', C: '平均數據法 > 供應商特定法 > 支出法', D: '三者精確度完全相同' }, answer: 'B', explanation: '供應商實測特定數據（Primary Data）精確度最高，其次為物理量平均數據法，以金額推估的支出法不確定度最高。' }
    ]
  };
  if (typeof root.__IPAS_REGISTER_SHARD__ === 'function') {
    root.__IPAS_REGISTER_SHARD__(payload.moduleId, payload.questions, payload.bankVersion);
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = payload;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
