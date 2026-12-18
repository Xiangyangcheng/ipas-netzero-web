/* ipas-netzero-web 題庫分片 M07 */
(function (root) {
  'use strict';
  var payload = {
    moduleId: 'M07',
    bankVersion: '2026.12.18-v1',
    questions: [
      { id: 'Q-M07A', moduleId: 'M07', questionType: 'single', difficulty: 'medium', subject: '考科二', unit: 'MODULE 07｜臺灣碳費', question: '依環境部《碳費收費辦法》，若某應盤查登錄排放源年排放量為 65,000 tCO₂e，且未申請高碳洩漏係數，扣除起徵免徵額 25,000 tCO₂e 後，若適用一般費率 300 元/tCO₂e，應繳納碳費為何？', options: { A: '1,950 萬元', B: '1,200 萬元', C: '750 萬元', D: '400 萬元' }, answer: 'B', explanation: '收費排放量 = 65,000 - 25,000 = 40,000 tCO₂e；應繳碳費 = 40,000 × 300 元 = 12,000,000 元（1,200 萬元）。' },
      { id: 'Q-M07B', moduleId: 'M07', questionType: 'single', difficulty: 'medium', subject: '考科二', unit: 'MODULE 07｜法規調和', question: '關於環境部與金管會調和企業碳盤查規範之最新方向，下列敘述何者正確？', options: { A: '上市櫃公司不得引用環境部範疇一、二查驗結果，必須重複盤查', B: '允許上市櫃直接引用環境部範疇一、二查驗結果，並免除範疇三強制第三方確信', C: '範疇三所有 15 項類別皆強制要求取得第三方合理保證', D: '中小企業須於 2026 年全面強制繳納碳費' }, answer: 'B', explanation: '兩部會調和後允許直接引用環境部查驗結果避免重複作業，且範疇三現階段免強制第三方確信。' }
    ]
  };
  if (typeof root.__IPAS_REGISTER_SHARD__ === 'function') {
    root.__IPAS_REGISTER_SHARD__(payload.moduleId, payload.questions, payload.bankVersion);
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = payload;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
