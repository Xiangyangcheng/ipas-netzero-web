# ipas-netzero-web 專案進度紀錄

## Phase 36：Git 歷史還原與純 CSS 隱藏策略（2026-12-30）
- [x] **36.1 歷史還原**：從正常運作之 Git commit (79823a1) 完整還原 ipmvp/index.html 的所有核心 JavaScript 互動腳本與 DOM 結構（含 selectTrunk、selectSubTopic 與子分頁渲染引擎）。
- [x] **36.2 純 CSS 隱藏冗餘元素**：採用 #header-q-count, .tree-l1-count, #topic-quiz-dock, #node-cta-top { display: none !important; }，在保持 100% 原始 DOM 與事件完整繫結的同時，完美達到畫面清爽、無題數徽章與無冗餘橫幅的效果。
- [x] **36.3 排版與分頁優化**：完成暖身艙網格滿寬鋪滿、分頁兩位數圓點不折行與表格標籤行距優化。
- [x] **36.4 正式網站同步與部署**：更新 PROGRESS.md，並執行 git commit 與 git push origin HEAD:main 推送至 Xiangyangcheng/ipas-netzero-web。
