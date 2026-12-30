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

## Phase 40：全站終極除錯、主題對應、極速切換與滿版排版優化（2026-12-30）
- [x] **40.1 徹底除錯與文本淨化**：確認全站 0 處 Git 衝突標記、HTML/JS/JSON 0 BOM、移除 `ipmvp/index.html` 可見區殘留 `window.IPMVP_CACHE.ALL` 變數文字與 `#warmup-mount`/`#metaphors-mount` 重複 `style` 屬性。
- [x] **40.2 跨頁參數與主題同步修復**：修復 `ipmvp/index.html` 舊版 `?quiz_kw=` 與 `?lab=` 失效路由，改以 `selectSubTopic` 與 `IPMVP_CACHE` 即時篩選連動；修正 `.tree-l2-btn[data-sub="L4_Weakness"] .tree-l2-tag` 選擇器。
- [x] **40.3 滿版對稱與高可讀性優化**：新增 `.grid-sym-2` 與 `.grid-sym-auto` 自適應對稱網格消除暖身艙與四大實務案例半邊空白，核心說明與條列提升至 `font-weight: 600`，`.step-dot` 維持 `min-width: 2rem; white-space: nowrap`。

## Phase 41：深層邏輯、狀態機、競態序號防護與監聽器防重除錯（2026-12-30）
- [x] **41.1 事件監聽器防重複掛載**：為 `ipmvp/index.html` 內 `#step-search-*`、`#term-live-search`、`#quiz-live-search`、`#f-unit`、`#f-qtype` 加上 `dataset.bound` 防護旗標，根絕多次初始化造成重複監聽。
- [x] **41.2 快速連點競態防護**：於 `selectSubTopic` 導入 `SWITCH_SEQ` 遞增序號比對與 `try...catch` 熔斷，確保平板快速連點僅提交最後一次有效切換。
- [x] **41.3 跨頁細節與自動化全檢**：`ipmvp/glossary.html` 核心內文提升至 `font-weight: 600`，全站 7 份 JSON、5 份 CSV、12 份 HTML 與 16 組 JS 語法全檢 0 錯誤。

## Phase 42：v3.0 防崩潰加固、架構鎖定與守門員腳本（2026-12-30）
- [x] **雙站架構已於 2026-12-30 完成 v3.0 驗收並上鎖，非經明確更新指令嚴禁更動版面結構**。
- [x] **防崩潰與儲存保護**：於 `ipmvp/index.html` 植入 `window.onerror`、`unhandledrejection` 與 `localStorage` 滿載記憶體降級護盾，並鎖定 `html, body { max-width: 100%; overflow-x: hidden; }`。
- [x] **架構鎖定與守門員**：建立 `ipmvp/ARCH_LOCK.json`（`LOCKED_PRODUCTION_V3`）與 `ipmvp/verify_lock.py`（5 大紅線全檢 PASS）。



