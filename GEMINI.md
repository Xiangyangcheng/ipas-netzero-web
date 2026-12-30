# ipas-netzero-web 專案規範與工作指令

## 專案部署前置規則
- **git push 前置檢查**：日後任何 AI 執行 `git push` 之前，**必須**先執行 `python verify_web.py` 檢查全站狀態，並確保回傳驗證完全通過（Exit Code 0）後，方可進行推送。
- **全站驗證範圍**：涵蓋所有核心 HTML 頁面、JSON 資料檔語法與必要資產完整性。
