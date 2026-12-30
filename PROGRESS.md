# ipas-netzero-web 專案進度紀錄

## Phase 42：專有名詞百科精準清理與資料查證（2026-12-30）
- [x] **42.1 百科圖譜精準清理**：移除 `ipmvp/glossary.html` 與 `ipmvp/index.html` 中名詞列表卡片與抽屜右側／標題後方的重複英文副標與冗餘徽章，讓中文名稱與分類標籤更寬敞清晰。
- [x] **42.2 建立並執行 audit_empty.py**：新增查證腳本，全面掃描專案資料庫與程式碼，確認零空欄位、零空回傳函數。
- [x] **42.3 全站驗收與提交**：執行 `python verify_web.py` 取得全數 PASS，完成本地 commit。

## Phase 41：全站五項強制除錯與優化（2026-12-30）
- [x] **41.1 徹底拔除空資料與空殼區塊**：移除 ipmvp/index.html 主幹四中無對應題目的 `L4_Special | 4.2 專項主題衝刺包` 按鈕與對應面板，並將 `L4_Weakness` 順修編號為 `4.2 錯題弱點雷達圖`，使主幹四兩大子題按鈕以 auto-fit 網格對稱鋪滿寬度（各佔 50%）。
- [x] **41.2 主題與真實資料 100% 對應**：核對所有主幹、子分頁與測驗引擎，確保點擊切換皆能正確繫結真實題庫與資料。
- [x] **41.3 畫面防溢出與自適應優化**：全面強化容器與表格自適應屬性（`max-width: 100%`、`overflow-x-hidden`、`min-width: 0`），確保手機與平板全自適應不破版。
- [x] **41.4 自動化驗收通過**：執行 `python verify_web.py` 掃描全站，確認 22 個檔案全數零錯誤通過。
- [x] **41.5 專案規範與線上推送**：更新專案規範（git push 前必跑 verify_web.py），並執行 git add、commit 與 push 推送上線。

## Phase 40：建置 verify_web.py 全站自動化驗證與 git push 前置規範（2026-12-30）
- [x] **40.1 建置 verify_web.py**：編寫並放置 `verify_web.py` 驗證腳本，全面檢查 HTML、JSON 語法及核心資源檔案。
- [x] **40.2 衝突修復與全站驗證通過**：成功修復歷史 Git 衝突標記與 JSON 解析問題，執行 `python verify_web.py` 取得全數通過。
- [x] **40.3 專案規範確立**：於 `GEMINI.md` 中新增專案規範，規定日後 AI 執行 `git push` 前必須先成功執行 `python verify_web.py` 並通過驗證。

## Phase 39：回滾 08cf2e5 效能重構（2026-12-30）
- [x] **39.1 版本回滾**：因預渲染重構導致主幹按鈕互動異常，已執行 git revert 08cf2e5 回滾至 9f3c06f 穩定切換版本，確保所有按鈕點擊 100% 正常運作。
- [x] **39.2 正式網站同步與部署**：更新 PROGRESS.md，並執行 git commit --amend 與 git push origin HEAD:main 推送至 Xiangyangcheng/ipas-netzero-web 正式倉庫。
