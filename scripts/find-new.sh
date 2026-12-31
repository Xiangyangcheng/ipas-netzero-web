#!/usr/bin/env bash
# 列出 raw/ 中「新檔」或「內容已修改」的檔案，每行格式：狀態<TAB>路徑
cd "$(dirname "$0")/.." || exit 1
LOG="scripts/處理紀錄.tsv"
touch "$LOG"

hash_of() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1
  else shasum -a 256 "$1" | cut -d' ' -f1; fi
}

[ -d raw ] || { echo "找不到 raw 資料夾" >&2; exit 1; }

find raw -type f \( -name '*.md' -o -name '*.txt' -o -name '*.pdf' \) -print0 |
while IFS= read -r -d '' f; do
  h=$(hash_of "$f")
  if ! cut -f2 "$LOG" | grep -qxF "$h"; then
    if cut -f1 "$LOG" | grep -qxF "$f"; then s="已修改"; else s="新檔"; fi
    printf '%s\t%s\n' "$s" "$f"
  fi
done
