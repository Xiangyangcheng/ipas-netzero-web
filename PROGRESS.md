# ipas-netzero-web 專案進度紀錄

## Phase 37：四大實務案例標籤修復、隱藏搜尋列與 0 題徽章（2026-12-30）
- [x] **37.1 實務應用案例標籤修復**：修正「四、四大實務應用案例」處損壞的 <div style="..."> 標籤，確保四張卡片完美渲染。
- [x] **37.2 隱藏冗餘搜尋列與 0 題徽章**：透過 CSS 隱藏 .uni-search-bar 搜尋列與二級子分頁的題數徽章（同時精準保留 L4_Weakness 右側的「雷達診斷」標籤）。
- [x] **37.3 正式網站同步與部署**：更新 PROGRESS.md，並執行 git commit 與 git push origin HEAD:main 推送至 Xiangyangcheng/ipas-netzero-web 正式倉庫。

## Phase 39：回滾 08cf2e5 效能重構（2026-12-30）
- [x] **39.1 版本回滾**：因預渲染重構導致主幹按鈕互動異常，已執行 git revert 08cf2e5 回滾至 9f3c06f 穩定切換版本，確保所有按鈕點擊 100% 正常運作。
- [x] **39.2 正式網站同步與部署**：更新 PROGRESS.md，並執行 git commit --amend 與 git push origin HEAD:main 推送至 Xiangyangcheng/ipas-netzero-web 正式倉庫。

## Phase 38：814 題庫擴充、修復 16 檔 Git 合併衝突與全站標籤齊平（2026-12-30）
- [x] **38.1 題庫擴充至 814 題**：同步 `data/exports/ipas_116_new_syllabus_b03.csv`（40 題）與 20 題高階 IPMVP 題目，更新 `BATCH_SCHEDULE.json`（`cacheVersion: "20261230.3"`）、`ipmvp/ipmvp_bank_20col.csv`、`ipmvp_questions.json`、`ipmvp_mindmap_tree.json` 與 `ipmvp_bundle.js`。
- [x] **38.2 徹底修復 16 檔 Git 衝突標記**：清除 `BATCH_SCHEDULE.json`、`ipmvp/data/*.json|js` 及 10 份 `ipmvp/*.html` 殘留之 `<<<<<<< HEAD` 衝突標記，並保留 Phase 37 修復樣式。
- [x] **38.3 全站 12 頁標籤與快取版本齊平**：統一更新為 `814 題` 與 `?v=20261230.3`，通過連結、語法與 JS bundle 載入驗證。
