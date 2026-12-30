# ipas-netzero-web 專案進度紀錄

## Phase 38：零延遲瞬切效能優化（2026-12-30）
- [x] **38.1 子分頁按鈕預渲染（0 毫秒瞬切）**：改用一次性預渲染所有主幹（Trunk 1-4）的二級子分頁群組容器，切換主幹時僅透過 CSS display: flex / display: none 瞬切顯示，徹底消除切換時的空白黑框與載入延遲。
- [x] **38.2 題庫與內容記憶體索引快取（TOPIC_INDEX_CACHE）**：在首輪載入時將所有題目依 unit 進行 O(1) 記憶體分組快取，避免每次點擊子分頁都重複對 754 題進行全量字串比對與過濾。
- [x] **38.3 按鈕點擊即時視覺回饋**：在 selectTrunk 的第一行立即更新主幹按鈕的 ctive 高亮狀態，確保點擊瞬間獲得即時反應。
- [x] **38.4 正式網站同步與部署**：更新 PROGRESS.md，並執行 git commit 與 git push origin HEAD:main 推送至 Xiangyangcheng/ipas-netzero-web 正式倉庫。
