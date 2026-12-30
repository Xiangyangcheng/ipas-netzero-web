/* ipas-netzero-web 題庫分片 M08 */
(function (root) {
  'use strict';
  var payload = {
    moduleId: 'M08',
    bankVersion: '2026.12.18-v1',
    questions: [
      { id: 'S2-0009', moduleId: 'M08', questionType: 'single', difficulty: 'medium', subject: '考科二', unit: 'MODULE 08｜SBTi 路徑', question: '企業參與科學基礎減碳目標倡議（SBTi）時，下列哪一項要求是必須遵守的？', options: { A: '僅需設定範疇一與範疇二的減碳目標', B: '減碳目標的設定需符合將全球升溫控制在 1.5°C 內的減碳路徑', C: '允許企業完全依賴購買碳權來達成 SBTi 的近期目標', D: '目標基準年可隨意更改以美化減碳績效' }, answer: 'B', explanation: 'SBTi 嚴格要求符合 1.5°C 路徑，且不允許使用碳抵換（Carbon Offsets）來達成近期減碳目標。' },
      { id: 'Q-M08', moduleId: 'M08', questionType: 'single', difficulty: 'medium', subject: '考科二', unit: 'MODULE 08｜TCFD 風險', question: '在氣候相關財務揭露（TCFD）架構中，因政府開徵碳費或歐盟實施 CBAM 而導致企業營運成本上升，屬於哪一類氣候風險？', options: { A: '急性實體風險（Acute Physical Risk）', B: '慢性實體風險（Chronic Physical Risk）', C: '政策與法規轉型風險（Transition Risk）', D: '市場聲譽機會（Opportunity）' }, answer: 'C', explanation: '碳定價、碳費與邊境調整機制等政策法規變動，屬於 TCFD 四大轉型風險中之「政策與法規風險」。' }
    ]
  };
  if (typeof root.__IPAS_REGISTER_SHARD__ === 'function') {
    root.__IPAS_REGISTER_SHARD__(payload.moduleId, payload.questions, payload.bankVersion);
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = payload;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
