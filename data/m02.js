/* ipas-netzero-web 題庫分片 M02 */
(function (root) {
  'use strict';
  var payload = {
    moduleId: 'M02',
    bankVersion: '2026.12.18-v1',
    questions: [
      { id: 'Q-16', moduleId: 'M02', questionType: 'single', difficulty: 'medium', subject: '考科一', unit: 'MODULE 02｜公用設施節能', question: '某廠冰水主機額定制冷量為 350 kW，耗電功率為 70 kW。若將其性能係數（COP）換算為能源效率比（EER，單位：kcal/(h·W)），其數值約為何？（取 1 kW = 860 kcal/h）', options: { A: '3.5 kcal/(h·W)', B: '4.3 kcal/(h·W)', C: '5.0 kcal/(h·W)', D: '5.8 kcal/(h·W)' }, answer: 'B', explanation: 'COP = 350 ÷ 70 = 5.0；EER = COP × 0.86 = 5.0 × 0.86 = 4.3 kcal/(h·W)。' },
      { id: 'Q-17', moduleId: 'M02', questionType: 'single', difficulty: 'medium', subject: '考科一', unit: 'MODULE 02｜親和定律', question: '某離心式冰水泵原以頻率 60 Hz 運轉，消耗功率為 30 kW。利用變頻器將頻率調降為 48 Hz，依據泵浦親和定律，調降後該水泵的理論軸功率約為多少 kW？', options: { A: '15.36 kW', B: '19.20 kW', C: '24.00 kW', D: '12.28 kW' }, answer: 'A', explanation: '因轉速 N 與電源頻率 f 成正比（N ∝ f），故 P₂ = P₁ × (N₂ / N₁)³ = P₁ × (f₂ / f₁)³ = 30 × (48 / 60)³ = 30 × 0.512 = 15.36 kW。' },
      { id: 'Q-18', moduleId: 'M02', questionType: 'single', difficulty: 'medium', subject: '考科一', unit: 'MODULE 02｜鍋爐節能', question: '某工業鍋爐每日消耗天然氣 1,000 m³（立方公尺），若燃燒效率自 80% 提升至 88%，在維持相同有效熱輸出條件下，每日可節省約多少 m³ 的天然氣？', options: { A: '80 m³', B: '91 m³', C: '100 m³', D: '120 m³' }, answer: 'B', explanation: '原有效熱量比例 = 1,000 × 0.8 = 800；提升後所需氣量 = 800 ÷ 0.88 ≈ 909.1 m³；節省量 = 1,000 - 909.1 ≈ 91 m³。' }
    ]
  };
  if (typeof root.__IPAS_REGISTER_SHARD__ === 'function') {
    root.__IPAS_REGISTER_SHARD__(payload.moduleId, payload.questions, payload.bankVersion);
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = payload;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
