# ipas-netzero-web 專案進度紀錄

## Phase 35：徹底排查與修復主幹與子分頁按鈕事件防呆（2026-12-30）
- [x] **35.1 核心切換函式強化**：為 selectTrunk 與 selectSubTopic 加上嚴格的 	ry...catch 例外捕捉與主控台錯誤日誌，徹底防止單行報錯導致整個分頁切換流程死當。
- [x] **35.2 按鈕事件綁定覆核**：確認主幹按鈕與二級子分頁按鈕的 onclick 事件呼叫與對應 JS 函式名稱完全一致。
- [x] **35.3 正式網站同步與部署**：完成驗證後更新 PROGRESS.md，並執行 git commit 與 git push origin HEAD:main 推送至 Xiangyangcheng/ipas-netzero-web。
