## [2027-01-01 10:02:00] 生成全生態總結歸檔純文字檔（20270101_iPAS_IPMVP_All_In_Archive.txt）
- **執行模型**：Cloud AI + Windows PowerShell (`export_all_in_txt.py`)
- **變更明細**：已輸出完整歸檔 `.txt` 至桌面及 `docs/20270101_iPAS_IPMVP_All_In_Archive.txt`。

---
## [2026-12-31 16:39:00] 2026 年終架構封存與雙站全綠燈結案紀錄（v3.7-unified）
- **執行模型**：Cloud AI + Windows PowerShell (`log_final_work.py`)
- **任務性質**：[任務結束完整紀錄存檔] 嚴格執行六步任務執行鐵律（步驟 5 & 6）
- **本階段完整工作成果明細**：
  1. **雙站 `v3.0` 生產骨架 100% 獨立復原與保護**：
     - **網站 A（`my-knowledge-base`｜iPAS 淨零中級 1,276 題平台）**：保留三階樹狀骨架、4×2 八宮格與九大深度研讀維度，零遮罩、零底部遮擋列。
     - **網站 B（`ipas-netzero-web`｜IPMVP 實戰 800 題平台）**：完整救回 `ipmvp/` 全套依賴腳本與題庫，保留三階樹狀手風琴與純淨 TTS 朗讀。
  2. **介面淨化與精準顯示控制**：
     - 全庫掃描並透過 `MutationObserver` 徹底移除外網訪客不適用的 `Notebook 追問` 按鈕（保留 `🔊 朗讀`）。
     - 精準鎖定「🏭 高雄石化／鋼鐵與大型公用系統連貫題組（1 情境＋3 子題）」僅在點選「8. 全庫模擬考」分頁時顯示，1～7 主題頁面保持完全純淨。
  3. **架構除錯與單一統一引擎整併（`v3.7-unified`）**：
     - 清除先前分次注入的零散腳本與所有 `setInterval` 背景輪詢，整併為單一防抖 `MutationObserver` 調度器，大幅降低手機與平板耗電。
     - 內建純本機零 API Key 秒搜過濾（`250ms` 防抖）、XSS 安全紅藍語意高亮、`Alt+C` 一鍵複製 Obsidian Markdown 筆記、以及工廠題組「全部展開／收合」與「已掌握 0/9 題計分條」。
     - 升級 `verify_lock.py` 守門員腳本（精準檢核各庫主入口檔）並通過全綠燈驗證。
  4. **自動化排程與全局執行鐵律**：
     - 部署每月 15 日凌晨官網公告自動篩選同步排程（`scripts/sync_official_notices.py`）。
     - 全局寫入「六步任務執行鐵律」（先提問 ➔ 先讀記錄看清單 ➔ 確認新/舊任務 ➔ 每次變更記錄 ➔ 結束記錄 ➔ 全模型一律遵守）。
- **下一步待辦清單（Next Action）**：
  - [ ] 後續若有新考點或高雄工業區新案例，直接增量擴充 `data/kaohsiung_factory_cases.json` 或對應 CSV/JS 題庫，嚴禁更動外層三階樹狀骨架。

---
## [2026-12-31 16:38:01] 雙站架構深度除錯與單一統一引擎整併（v3.7-unified-20261231_163801）
- 執行模型：Cloud AI + Windows PowerShell
- 變更：整併為單一防抖 MutationObserver 引擎、精準鎖定「8. 全庫模擬考」顯示工廠題組、守門員體檢全綠燈。

---
## [2026-12-31 16:28:40] 修正工廠連貫題組觸發條件（移除「弱點分析」誤判）（v3.6-fix-20261231_162840）
- 變更：僅在畫面實際渲染出「開始 20 題弱點特訓」或「開始 50 題全真模擬考」時才顯示 `#kh-factory-cluster`。

---
## [2026-12-31 16:26:34] 調整高雄工廠連貫題組顯示條件（僅限 8. 全庫模擬考）（v3.5-scope-20261231_162634）
- **執行模型**：Cloud AI + Windows PowerShell (`scope_factory_cases.py`)
- **任務性質**：[局部無損介面優化] 限定 `#kh-factory-cluster` 僅在「8. 全庫模擬考」分頁顯示，1～7 主題頁面自動隱藏
- **變更明細**：修改 `ipmvp\index.html`，預設隱藏工廠題組並綁定分頁狀態同步器。
- **下一步待辦**：確認切換 1～7 主題時版面乾淨無工廠題組，點選「8. 全庫模擬考」時自動出現。

---
## [2026-12-31 16:20:08] 徹底根除雙站「Notebook 追問」按鈕（源碼移除＋MutationObserver 攔截）（v3.4-clean-20261231_162008）
- **執行模型**：Cloud AI + Windows PowerShell (`deep_clean_notebook.py`)
- **任務性質**：[延續介面淨化任務] 修正子節點數量限制並掃描全庫 `.html`/`.js` 源碼移除該按鈕
- **變更明細**：修改 `index.html, ipmvp\index.html`，直接刪除 `<button>...Notebook 追問...</button>` 並加入 DOM 變動即時移除監聽器。
- **下一步待辦**：開啟下方帶 `?v=20261231_162008` 參數網址確認按鈕徹底消失。

---
## [2026-12-31 16:16:55] 雙站清理：移除外網不適用之「Notebook 追問」按鈕（v3.3-clean-20261231_161655）
- **執行模型**：Cloud AI + Windows PowerShell (`clean_notebook_btn.py`)
- **任務性質**：[局部無損介面淨化] 保留 `🔊 朗讀` 功能，移除外網訪客不適用的 `Notebook 追問` 按鈕
- **變更明細**：修改 `ipmvp\index.html`，從靜態 DOM 與動態手風琴渲染層雙重移除 `Notebook 追問` 按鈕。
- **下一步待辦**：開啟雙站網址（`Ctrl+Shift+R`）確認該按鈕已完全消失，介面更清爽一致。

---
## [2026-12-31 16:11:51] ALL-IN 進度存檔與高雄工廠連貫題組前端互動卡片上線（v3.2-kh-20261231_161151）
- **執行模型**：Cloud AI + Windows PowerShell (`all_in_milestone_and_cases.py`)
- **任務性質**：[延續任務完工存檔] 嚴守 v3.0 三階樹狀骨架，完成前端工廠連貫題組無損渲染與全庫存檔
- **已完成里程碑總結**：
  1. **雙站 `v3.0` 獨立復原與保護**：網站 A（iPAS 中級 1,276 題）與網站 B（IPMVP 實戰 800 題）完全保留三階樹狀骨架、零黑遮罩、零底部遮擋列。
  2. **無損功能疊加**：已上線純本機零 API Key 秒搜過濾（`250ms` 防抖）、XSS 安全紅藍語意高亮、`Alt+C` 一鍵複製 Obsidian 筆記、以及每月 15 日官網公告篩選排程。
  3. **高雄工廠實務連貫題組互動卡片上線**：已在雙站頁面底部安全掛載 `#kh-factory-cluster`（1 情境 3 行參數條 ＋ 3 連貫子題漸進解鎖 ＋ 考官誘答排雷）。
- **下一步待辦清單（Next Tasks）**：
  - [ ] 擴充更多高雄臨海／林園工業區製程碳盤查與公用系統節能變形題至 `data/kaohsiung_factory_cases.json`（前端將自動無縫讀取渲染）。

---
## [2026-12-31 16:10:43] 階段性總結存檔：雙站 v3.0 復原、局部無損優化與六步執行鐵律定案
- **執行模型**：Cloud AI + Windows PowerShell (`archive_milestone.py`)
- **任務性質**：[階段結案存檔] 全生態架構定案與任務清單同步
- **已鎖定生產基準（嚴禁擅自改版）**：
  1. **網站 A（iPAS 淨零碳規劃管理師中級平台）**：已從 Git Commit `2dbe7b1` 100% 獨立復原 `v3.0` 三階樹狀架構（1,276 題庫），並於 Commit `2ff9ca1` 無損疊加純本機秒搜、XSS 安全紅藍語意高亮、`Alt+C` 一鍵複製 Obsidian 筆記與高雄工廠實務題組（`data/kaohsiung_factory_cases.json`）。
  2. **網站 B（IPMVP 國際量測與驗證實戰平台）**：已從 Git Commit `1515094` 完整還原 `ipmvp/` 全套依賴腳本與 800 題庫（Commit `87a9a70`），並於 Commit `1d0c4bf` 無損疊加優化外掛與高雄工業區冰水主機／空壓機連貫案例。
  3. **中央技能庫與自動化排程（`central-ai-skills`）**：已於 Commit `b89583e` 全面寫入「六步任務執行鐵律（先提問 ➔ 先讀記錄看清單 ➔ 確認新/舊任務 ➔ 每次變更記錄 ➔ 結束記錄 ➔ 全模型一律遵守）」，並部署每月 15 日官網公告自動篩選同步排程（`scripts/sync_official_notices.py`）。
- **下一步待辦清單（Next Tasks）**：
  - [ ] 將 `data/kaohsiung_factory_cases.json` 的 3 組 9 題工廠連貫案例直接渲染整合進前端「情境分析應用」互動卡片區。
  - [ ] 持續擴充特定單元法規四格卡與計算題 One by One 變形題庫。

---
## [2026-12-31 16:08:07] ALL-IN 局部無損功能疊加＋高雄工廠案例＋每月 15 日排程（v3.1-nd-20261231_160807）
- 執行模型：Cloud AI + Windows Python
- 變更：注入本機秒搜與紅藍高亮、新增高雄工廠連貫題組、部署每月15日官網同步排程。

---
## [2026-12-31 16:02:18] 完整還原 IPMVP 平台全部依賴腳本與題庫檔（Commit 1515094）
- **執行模型**：Cloud AI + Windows Python Script
- **任務性質**：[延續除錯任務] 修復 `window.IPMVP_STUDY_GUIDES` 與 `IPMVP_ENGINE` 缺失錯誤
- **變更明細**：自 Git Commit `1515094` 完整還原 `ipmvp/` 目錄下共 47 個檔案（含 JS 引擎與題庫資料）。
- **下一步待辦**：確認網站 B（IPMVP）紅底錯誤提示消失、800 題與研讀指南正常載入後，啟動局部無損功能疊加。

---
## [2026-12-31 15:56:37] Windows 筆電還原 v3.0 定案原版 (20261231_155637)
- 來源 Commit：1515094 (ipmvp/index.html)
- 狀態：100% 獨立復原並鎖定 v3.0 骨架

---
## [2026-12-31 15:12:15] 清除 iPAS 首頁殘留全螢幕暗色遮罩（v20261231_151215）
- **執行模型**：Cloud AI ➔ Local Python Script (`kill_dark_mask.py`)
- **任務性質**：[延續除錯任務] 局部無損修復（保留三階樹狀骨架）
- **變更明細**：
  - 修改檔案：`~/ipas-netzero-web/index.html`（備份檔：`/data/data/com.termux/files/home/ipas-netzero-web/.bak_archive/index.html.20261231_151215.bak`）
  - 修復內容：新增 `nukeFullscreenMasks()` 物理清除器，精準移除蓋住全螢幕的無文字暗色 `fixed` 遮罩層並恢復頁面點擊權限。
- **下一步待辦**：開啟驗收網址確認畫面明亮可點擊。

---
## [2026-12-31 15:09:36] 升級全局「六步任務執行鐵律」規範
- **執行模型**：Cloud AI ➔ Local Sync Script
- **任務性質**：[新規範建置] 全生態 AI 執行紀律升級
- **變更明細**：更新 `RULES.md`、`GEMINI.md`、`CLAUDE.md` 為六步強制執行流程（先提問 ➔ 讀記錄看清單 ➔ 確認新/舊任務 ➔ 每次變更記錄 ➔ 結束記錄 ➔ 全模型強制遵守）
- **下一步待辦**：後續任何 AI 啟動前須先讀取本紀錄，並主動確認任務性質後再執行

---
## [2026-12-31 15:07:38] 定案版復原、局部無損優化與全局執行鐵律建置（v20261231_150738）
- **執行模式**：全自動本地整合腳本（零 AI 額度消耗，嚴格遵守三階樹狀定案架構）
- **完成項目**：
  1. 復原並鎖定雙站定案版「三階樹狀架構」（單行微儀表列＋4×2 八宮格＋全寬無遮罩卡片）。
  2. 無損注入開機強制清快取（`v20261231_150738`）、純本機零 API Key 秒搜過濾（`250ms` 防抖）與防溢位不斷詞保護。
  3. 部署每月 15 日官網公告篩選同步排程（`scripts/sync_official_notices.py`）。
  4. 寫入最高執行鐵律（先看紀錄 ➔ 只做局部無損優化 ➔ 結束寫紀錄）。
- **下一步待辦**：後續任何新題庫或局部內容新增，必須先讀取本紀錄，嚴禁更動外層三階樹狀骨架。

---
# ipas-netzero-web 專案進度紀錄

## Phase 39：回滾 08cf2e5 效能重構（2026-12-30）
- [x] **39.1 版本回滾**：因預渲染重構導致主幹按鈕互動異常，已執行 git revert 08cf2e5 回滾至 9f3c06f 穩定切換版本，確保所有按鈕點擊 100% 正常運作。
- [x] **39.2 正式網站同步與部署**：更新 PROGRESS.md，並執行 git commit --amend 與 git push origin HEAD:main 推送至 Xiangyangcheng/ipas-netzero-web 正式倉庫。

## Phase 40：`netzero-ui-ux-optimizer` 雙平台 UX 全面升級、官方公告自動同步與防呆驗證（2026-12-31 Asia/Taipei）
- [x] **40.1 iPAS 淨零碳規劃管理師中級平台重構**（`index.html` + `js/netzero-ux-engine.js`）：建立 `index.html.20261231_025724.bak` 備份；導入嚴格 CSP `connect-src` 白名單、Critical Inline CSS、360px 零溢位與 48px 拇指列；修復左側進度條與已讀章節數單一真相源同步；實作 4 大核心模組（主題觀念／法規四格拆解卡／5 步計算題 One by One＋本地 What-If 變形題／1 工廠情境＋3 連貫子題）、XSS-Safe TextNode 語意螢光標註、側邊滑出 3 題抽屜、3 秒雷達＋5 大考官誘答標籤、艾賓浩斯 `1/3/7/21d` 連對 2 次解鎖、考前 10 分鐘 30 題衝刺、Obsidian 匯出、IndexedDB 離線快取與 3 秒純離線降級。
- [x] **40.2 IPMVP 國際量測與驗證平台重構**（`ipmvp/index.html` + `ipmvp/ipmvp-ux-engine.js`）：建立 `ipmvp/index.html.20261231_105813.bak` 備份並 100% 保留原有主幹／子分頁切換與純淨 TTS；導入右上角齒輪設定搜尋彈窗、Options A/B/C/D 條件矩陣與五大公用系統四模組實戰；並以乾淨 814 題版本修復 `ipmvp/data/ipmvp_bundle.js` 殘留 Git 合併衝突標記。
- [x] **40.3 官方公告資料與零瀏覽器驗證**：同步 `data/official_notices.json`（含 115–116 年考期基準與 6 大官方監控來源）；`verify_web.py` 全數 **19/19 項紅線與 4 項邊界審計 ALL PASS（0 Error）**，`secret_scan.py` **0 金鑰命中**。

## Phase 41：`netzero-ui-ux-optimizer` v1.0 定版升級與四項極限壓力驗證（2026-12-31 Asia/Taipei）
- [x] **41.1 iPAS 淨零平台 v1.0 升級**（`index.html` + `js/netzero-ux-engine.js`，備份 `index.html.20261231_032741.bak`）：導入全域錯誤邊界（`error` / `unhandledrejection` / `safeRender` / `safeGet`）、三層防當機載入（IndexedDB 0ms ➔ GAS 3s AbortController ➔ 靜態降級）與 `requestIdleCallback` 預載；強化 Flex/Grid `min-width: 0`、`overflow-wrap: anywhere`、`clamp(16px, 2vw, 18px)`、`line-height: 1.75` 與 `tabular-nums`；加入 12 單元 30 秒置頂 `【口訣】`、`💡 一句話` 白話橫幅、全數 **172/172** 選項壓縮 <= 25 中文字、高雄石化／鋼鐵實務題組（汽電共生／重油改天然氣 3%、CBAM `SEEg`、2.5 萬噸碳費優惠費率＋預設 3 行收合）、`40px` 零 API Key `display: none` 秒搜＋`隱藏定義抽考`、計算機防呆（`padding-top: 24px`、千分位 `500,000`、預設鎖定 `🔒 0.494` 解鎖還原、考官陷阱提示、Markdown 複製）。
- [x] **41.2 IPMVP 實戰平台 v1.0 升級**（`ipmvp/index.html` + `ipmvp/ipmvp-ux-engine.js`，備份 `ipmvp/index.html.20261231_032856.bak`）：保留 100% 主幹／子分頁切換、814 題與純淨 TTS；導入全域錯誤邊界、三層防當機載入、`requestIdleCallback`、`min-width: 0` + `overflow-wrap: anywhere` + `tabular-nums`、置頂 30 秒 `【口訣】` 與 `💡 一句話`、全數 **76/76** 引擎選項 <= 25 中文字、高雄石化／鋼鐵廠冰水主機與空壓機 Option B/C＋OAT 例行調整 3 行收合題組、`40px` 零 API Key 秒搜＋`隱藏定義抽考`、M&V 計算機防呆（`🔒 0.494`、千分位、考官陷阱提示、Markdown 複製）與完整 UMD 壓力測試匯出。
- [x] **41.3 純 Node.js VM 極限壓力審計全數通過**：`verify_web.py` v1.0 **33/33 ALL PASS（0 Error）** — 1,000 題分頁＋秒搜耗時 **iPAS 0.86ms / IPMVP 0.76ms**（< 250ms）、630 字零空白長字串＋XSS 探針 0 崩潰 0 外洩、GAS HTTP 500／3s AbortController／離線／`{}`/`[]`/`null` 全過關、`secret_scan.py` **0 金鑰命中**。

## Phase 42：2027-01-02 v3.5 雙站優化完工與上線驗收
- [x] **42.1 IPMVP 單頁三階架構升級**（`ipmvp/index.html`、`ipmvp/data/ipmvp_study_guides.js`、`ipmvp/js/ipmvp_quiz_engine.js`、`ipmvp/blueprint_deck.html`）：套用雙欄費曼類比卡片（T1–T6）、`requestAnimationFrame` SVG 節流與 `contain: layout style`、計算題逐步解鎖（Step 1–3）、3 秒關鍵詞雷達＋五大誘答標籤、`T8` 10 分鐘高頻弱點衝刺，以及工程藍圖簡報／圖卡助理／Firebase 雙端同步入口；`ipmvp/verify_lock.py` 與 `820x1180`/`390x844` 瀏覽器實測全數 PASS。
