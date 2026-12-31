@echo off
chcp 65001 >nul
echo ======================================================
echo  Obsidian 知識庫每週自動化排程維護 (Weekly Pipeline)
echo  執行時間: %date% %time%
echo ======================================================

:: 1. 設定工作目錄與環境路徑
cd /d "C:\Users\xiang\Downloads\my-knowledge-base\my-knowledge-base\scripts"

:: 2. 執行概念詞典自動排重與清理
echo [1/3] 執行概念詞典清理與排重...
python clean_concepts.py

:: 3. 執行概念雙向鏈結批次寫入 (正式模式)
echo [2/3] 執行筆記跨篇概念鏈結更新...
python link_notes.py

:: 4. 執行 Git 自動備份與版本提交 (指南 4-4 閉環)
echo [3/3] 執行 Git 版本控制自動提交與推播...
cd /d "C:\Users\xiang\Downloads\my-knowledge-base\my-knowledge-base"
git add .
git commit -m "Auto Weekly Maintenance [%date%]"
git push origin master

echo ======================================================
echo  本週維護排程已全數順利完成！
echo ======================================================
exit /b 0