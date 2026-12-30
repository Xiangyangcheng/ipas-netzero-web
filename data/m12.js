/* ipas-netzero-web 題庫分片 M12 */
(function (root) {
  'use strict';
  var payload = {
    moduleId: 'M12',
    bankVersion: '2026.12.18-v1',
    questions: [
      { id: 'Q-M12A', moduleId: 'M12', questionType: 'single', difficulty: 'medium', subject: '考科二', unit: 'MODULE 12｜歐盟 CBAM', question: '依據 2026 年歐盟 CBAM 正式期最新規則，關於豁免門檻與預設值加成規定，下列敘述何者正確？', options: { A: '年進口淨重 50 公噸以下免除 CBAM 義務；若採預設值，2026 至 2028 年分別加成 10%、20%、30%', B: '所有進口商品無論重量皆須申報，且無豁免門檻', C: '台灣已繳納之碳費完全不能於 CBAM 憑證費用中抵扣', D: '預設值每年給予 20% 折扣優惠' }, answer: 'A', explanation: '歐盟 CBAM 正式期確立年進口 50 公噸以下豁免門檻，採預設值將逐年加成懲罰，且已實際繳納之來源國碳價可檢據抵扣。' },
      { id: 'Q-M12B', moduleId: 'M12', questionType: 'single', difficulty: 'medium', subject: '考科二', unit: 'MODULE 12｜供應鏈減碳', question: '面對大型品牌客戶要求供應鏈於 2030 年達成產品碳足跡（PCF）減量 30%，台灣製造業供應商最優先且具成本效益的行動順序應為何？', options: { A: '立即全面購買國外碳權抵換 30%', B: '先完成製程盤查找出排放熱區 → 推動公用設施節能與製程改善 → 依序導入綠電 CPPA/T-REC', C: '拒絕提供數據並更換原料供應商', D: '僅修改產品包裝標籤' }, answer: 'B', explanation: '供應鏈減碳應遵循「先盤查、再自身節能減碳、後採購綠電」之減碳階層，兼顧成本與客戶稽核要求。' }
    ]
  };
  if (typeof root.__IPAS_REGISTER_SHARD__ === 'function') {
    root.__IPAS_REGISTER_SHARD__(payload.moduleId, payload.questions, payload.bankVersion);
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = payload;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
