#!/usr/bin/env bash
# 用法一：bash scripts/mark-done.sh "raw/某檔案.md" "對應的筆記名稱"
# 用法二：bash scripts/mark-done.sh --all   （把目前 raw/ 全部標記為已處理，不產生筆記）
cd "$(dirname "$0")/.." || exit 1
LOG="scripts/處理紀錄.tsv"
touch "$LOG"

hash_of() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1
  else shasum -a 256 "$1" | cut -d' ' -f1; fi
}

record() {
  local f="$1" note="$2" h tmp
  [ -f "$f" ] || { echo "找不到檔案：$f" >&2; return 1; }
  h=$(hash_of "$f")
  tmp=$(mktemp)
  awk -F'\t' -v p="$f" '$1!=p' "$LOG" > "$tmp" && mv "$tmp" "$LOG"
  printf '%s\t%s\t%s\t%s\n' "$f" "$h" "$(date +%F)" "$note" >> "$LOG"
  echo "已記錄：$f"
}

if [ "$1" = "--all" ]; then
  find raw -type f \( -name '*.md' -o -name '*.txt' -o -name '*.pdf' \) -print0 |
  while IFS= read -r -d '' f; do record "$f" "（初始化略過）"; done
else
  [ -n "$1" ] && [ -n "$2" ] || { echo "用法：bash scripts/mark-done.sh \"raw/檔案\" \"筆記名稱\"" >&2; exit 1; }
  record "$1" "$2"
fi
