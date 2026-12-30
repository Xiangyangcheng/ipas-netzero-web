/* ipas-netzero-web 輕量題庫索引 (讀寫分離：首頁僅載入此檔，不預載各單元題幹與詳解) */
(function (root) {
  'use strict';
  var manifest = {
    bankVersion: '2026.12.18-v5',
    updatedAt: '2026-12-18T21:45:00+08:00',
    totalQuestions: 144,
    modules: {
      M01: { id: 'M01', file: 'data/m01.js', count: 1, byType: { single: 1, multiple: 0, calc: 0 }, byDifficulty: { easy: 0, medium: 1, hard: 0 } },
      M02: { id: 'M02', file: 'data/m02.js', count: 3, byType: { single: 3, multiple: 0, calc: 0 }, byDifficulty: { easy: 0, medium: 3, hard: 0 } },
      M03: { id: 'M03', file: 'data/m03.js', count: 3, byType: { single: 3, multiple: 0, calc: 0 }, byDifficulty: { easy: 0, medium: 3, hard: 0 } },
      M04: { id: 'M04', file: 'data/m04.js', count: 3, byType: { single: 3, multiple: 0, calc: 0 }, byDifficulty: { easy: 0, medium: 3, hard: 0 } },
      M05: { id: 'M05', file: 'data/m05.js', count: 121, byType: { single: 77, multiple: 24, calc: 20 }, byDifficulty: { easy: 36, medium: 61, hard: 24 } },
      M06: { id: 'M06', file: 'data/m06.js', count: 2, byType: { single: 2, multiple: 0, calc: 0 }, byDifficulty: { easy: 0, medium: 2, hard: 0 } },
      M07: { id: 'M07', file: 'data/m07.js', count: 2, byType: { single: 2, multiple: 0, calc: 0 }, byDifficulty: { easy: 0, medium: 2, hard: 0 } },
      M08: { id: 'M08', file: 'data/m08.js', count: 2, byType: { single: 2, multiple: 0, calc: 0 }, byDifficulty: { easy: 0, medium: 2, hard: 0 } },
      M09: { id: 'M09', file: 'data/m09.js', count: 2, byType: { single: 2, multiple: 0, calc: 0 }, byDifficulty: { easy: 0, medium: 2, hard: 0 } },
      M10: { id: 'M10', file: 'data/m10.js', count: 1, byType: { single: 1, multiple: 0, calc: 0 }, byDifficulty: { easy: 0, medium: 1, hard: 0 } },
      M11: { id: 'M11', file: 'data/m11.js', count: 2, byType: { single: 2, multiple: 0, calc: 0 }, byDifficulty: { easy: 0, medium: 2, hard: 0 } },
      M12: { id: 'M12', file: 'data/m12.js', count: 2, byType: { single: 2, multiple: 0, calc: 0 }, byDifficulty: { easy: 0, medium: 2, hard: 0 } }
    }
  };
  root.IPAS_MANIFEST = manifest;
  if (typeof module === 'object' && module.exports) {
    module.exports = manifest;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
