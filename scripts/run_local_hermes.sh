#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$HOME/vault"
MODE="${1:-daily}"
export TZ="Asia/Taipei"

cd "$REPO_DIR"

# 1. 載入本地金鑰與環境變數
[ -f "$HOME/.gemini_key" ] && export GEMINI_API_KEY="$(tr -d '[:space:]' < "$HOME/.gemini_key")"
[ -f "$HOME/.gcp_sa.json" ] && export GOOGLE_APPLICATION_CREDENTIALS="$HOME/.gcp_sa.json"
[ -f "$HOME/.hermes_env" ] && source "$HOME/.hermes_env"

# 2. 同步最新技能檔與倉庫狀態
mkdir -p "$HOME/.hermes/skills"
[ -d "$REPO_DIR/.hermes/skills" ] && cp -f "$REPO_DIR/.hermes/skills/"*.md "$HOME/.hermes/skills/" 2>/dev/null || true
git pull --rebase origin main || true

TW_DOW=$(date +%u)   # 1=週一 ... 7=週日
TODAY=$(date +%Y-%m-%d)
echo "=== [$TODAY $(date +%H:%M:%S)] 本地 Hermes 啟動模式: $MODE (星期 $TW_DOW) ==="

# 3. 週六特殊時段觸發（08:00 發卷 / 22:00 零分稽核）
if [ "$MODE" == "dispatch" ]; then
  curl -s -X POST "$GAS_WEBHOOK_URL" -H "Content-Type: application/json" -d '{"action":"dispatch_exam"}'
  exit 0
fi

if [ "$MODE" == "timeout" ]; then
  curl -s -X POST "$GAS_WEBHOOK_URL" -H "Content-Type: application/json" -d '{"action":"check_timeout"}'
  exit 0
fi

# 3.5 執行日曆與倒數更新
python3 "$REPO_DIR/scripts/calendar_and_countdown.py" || true

# 4. 每日 06:00 本地 Hermes 多角色自動化管線
case "$TW_DOW" in
  1)
    hermes chat --yolo -s reg-collector -q "執行週一任務：蒐集環境部、金管會、經濟部能源署、內政部國土署最新淨零碳法規，存入 01_Inbox_Raw/TW_Regs/。" || true
    hermes chat --yolo -s note-architect -q "執行週一任務：依官方課綱檢查並建立三階樹狀資料夾結構（IPAS_中級 與 IPMVP）。" || true
    hermes chat --yolo -s exam-maker -q "執行週一任務：生成 iPAS 中級模擬試題 10 題並匯入 Google Sheet。" || true
    hermes chat --yolo -s executive-officer -q "執行週一任務：同步 2027 年官方考試行事曆至 Google 日曆，並依距離天數設定紅(<=7天)/黃(8-14天)/綠(>=15天)顏色。" || true
    ;;
  2)
    hermes chat --yolo -s reg-collector -q "執行週二任務：蒐集國際標準組織或框架最新動態，存入 01_Inbox_Raw/Intl_Standards/。" || true
    hermes chat --yolo -s note-architect -q "執行週二任務：補齊三階空資料夾筆記（套用國家考試範本），並執行四類資料夾分流規則。" || true
    hermes chat --yolo -s exam-maker -q "執行週二任務：生成 IPMVP 模擬試題 10 題並匯入 Google Sheet。" || true
    hermes chat --yolo -s executive-officer -q "執行週二任務：更新線上測驗網頁的 iPAS 中級考試倒數天數、紅黃綠字體與對應出題規模（50/25/15題）。" || true
    ;;
  3)
    hermes chat --yolo -s reg-collector -q "執行週三任務：蒐集淨零與能源最新時事新聞，存入 01_Inbox_Raw/News/。" || true
    python3 "$REPO_DIR/scripts/sheet_dedup_and_audit.py" || true
    hermes chat --yolo -s exam-maker -q "讀取 03_Mock_Exams/last_audit_report.json，針對 refill_needed_by_unit 中被刪除的重複題數量重新命題補足，並寫入 Google Sheet。" || true
    hermes chat --yolo -s executive-officer -q "執行週三任務：更新線上測驗網頁的 IPMVP 考試倒數天數、紅黃綠字體與對應出題規模（50/25/15題）。" || true
    ;;
  4)
    hermes chat --yolo -s reg-collector -q "執行週四任務：彙整本週法規、標準與新聞資料並驗證格式。" || true
    hermes chat --yolo -s exam-maker -q "執行週四任務：依紅黃綠階段題數與弱點權重，生成週末 iPAS 中級與 IPMVP 正式模擬試題並審核國考規範。" || true
    ;;
  5)
    hermes chat --yolo -s reg-collector -q "執行週五任務：建立『日期、主題、核心議題50字、條例重點5點』摘要，並串接 Obsidian 雙向連結。" || true
    hermes chat --yolo -s note-architect -q "執行週五任務：更新 wiki/ 概念百科詞條與知識地圖。" || true
    ;;
  6)
    echo "週六測驗日：等待 08:00 發卷與 22:00 逾時稽核觸發。"
    ;;
  7)
    hermes chat --yolo -s executive-officer -q "執行週日任務：統計分數、缺考與各單元錯題率，生成弱點分析報告寄發 Email，並更新下週出題權重。" || true
    ;;
esac

# 5. 執行本地 LLM Wiki 雙向連結與 Frontmatter 正規化腳本
[ -f "$REPO_DIR/normalize_frontmatter.py" ] && python3 "$REPO_DIR/normalize_frontmatter.py" || true
[ -f "$REPO_DIR/link_notes.py" ] && python3 "$REPO_DIR/link_notes.py" || true

# 6. 自動推送成果至 GitHub 進行雲端備份
git add .
if ! git diff --staged --quiet; then
  git commit -m "chore(local-hermes): 本地自動執行更新 [$TODAY]" || true
  git push origin main || true
fi
