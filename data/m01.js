/* ipas-netzero-web 題庫分片 M01 */
(function (root) {
  'use strict';
  var payload = {
    moduleId: 'M01',
    bankVersion: '2026.12.18-v1',
    questions: [
      { id: 'Q-M01', moduleId: 'M01', questionType: 'single', difficulty: 'medium', subject: '考科一', unit: 'MODULE 01｜碳盤查與能源盤查', question: '企業推動能源盤查與碳盤查時，下列何者最能正確說明兩者的主要差異？', options: { A: '能源盤查重在辨識能源結構與效率瓶頸，碳盤查用於量化溫室氣體排放結果', B: '能源盤查目的在於計算溫室氣體排放量，碳盤查用於追蹤能源消耗', C: '兩者在盤查內容與計算方法上完全相同，僅名稱不同', D: '能源盤查主要用於對外揭露查證，碳盤查僅用於內部管理' }, answer: 'A', explanation: '碳盤查量化溫室氣體排放總量以供對外揭露；能源盤查解析能源流向與效率瓶頸以支援節能改善。' }
    ]
  };
  if (typeof root.__IPAS_REGISTER_SHARD__ === 'function') {
    root.__IPAS_REGISTER_SHARD__(payload.moduleId, payload.questions, payload.bankVersion);
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = payload;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
