# ipas-netzero-web 專案進度紀錄

## Phase 39：回滾 08cf2e5 效能重構（2026-12-30）
- [x] **39.1 版本回滾**：因預渲染重構導致主幹按鈕互動異常，已執行 git revert 08cf2e5 回滾至 9f3c06f 穩定切換版本，確保所有按鈕點擊 100% 正常運作。
- [x] **39.2 正式網站同步與部署**：更新 PROGRESS.md，並執行 git commit --amend 與 git push origin HEAD:main 推送至 Xiangyangcheng/ipas-netzero-web 正式倉庫。

## Phase 40：`netzero-ui-ux-optimizer` 雙平台 UX 全面升級、官方公告自動同步與防呆驗證（2026-12-31 Asia/Taipei）
- [x] **40.1 iPAS 淨零碳規劃管理師中級平台重構**（`index.html` + `js/netzero-ux-engine.js`）：建立 `index.html.20261231_025724.bak` 備份；導入嚴格 CSP `connect-src` 白名單、Critical Inline CSS、360px 零溢位與 48px 拇指列；修復左側進度條與已讀章節數單一真相源同步；實作 4 大核心模組（主題觀念／法規四格拆解卡／5 步計算題 One by One＋本地 What-If 變形題／1 工廠情境＋3 連貫子題）、XSS-Safe TextNode 語意螢光標註、側邊滑出 3 題抽屜、3 秒雷達＋5 大考官誘答標籤、艾賓浩斯 `1/3/7/21d` 連對 2 次解鎖、考前 10 分鐘 30 題衝刺、Obsidian 匯出、IndexedDB 離線快取與 3 秒純離線降級。
- [x] **40.2 IPMVP 國際量測與驗證平台重構**（`ipmvp/index.html` + `ipmvp/ipmvp-ux-engine.js`）：建立 `ipmvp/index.html.20261231_105813.bak` 備份並 100% 保留原有主幹／子分頁切換與純淨 TTS；導入右上角齒輪設定搜尋彈窗、Options A/B/C/D 條件矩陣與五大公用系統四模組實戰；並以乾淨 814 題版本修復 `ipmvp/data/ipmvp_bundle.js` 殘留 Git 合併衝突標記。
- [x] **40.3 官方公告資料與零瀏覽器驗證**：同步 `data/official_notices.json`（含 115–116 年考期基準與 6 大官方監控來源）；`verify_web.py` 全數 **19/19 項紅線與 4 項邊界審計 ALL PASS（0 Error）**，`secret_scan.py` **0 金鑰命中**。

