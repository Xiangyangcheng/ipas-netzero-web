#!/usr/bin/env bash
# 太平洋時間（America/Los_Angeles）額度日與角色每日上限計算工具（W1-06）
set -euo pipefail

# 依指定 ISO-8601 時間（或當下時間）取得太平洋時間 YYYY-MM-DD 與星期（1=週一..7=週日）
_pacific_query() {
  local mode="$1"
  local at_iso="${2:-}"

  if [[ -z "${at_iso}" ]]; then
    case "${mode}" in
      day) TZ="America/Los_Angeles" date "+%Y-%m-%d" ;;
      dow) TZ="America/Los_Angeles" date "+%u" ;;
      *)
        printf '[ERROR] 不支援的查詢模式：%s\n' "${mode}" >&2
        return 1
        ;;
    esac
    return 0
  fi

  TZ="America/Los_Angeles" python3 - "${mode}" "${at_iso}" <<'PY'
import sys
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

mode = sys.argv[1]
raw = sys.argv[2].strip()
if raw.endswith("Z"):
    raw = raw[:-1] + "+00:00"
dt = datetime.fromisoformat(raw)
if dt.tzinfo is None:
    dt = dt.replace(tzinfo=timezone.utc)
pt = dt.astimezone(ZoneInfo("America/Los_Angeles"))
if mode == "day":
    print(pt.strftime("%Y-%m-%d"))
elif mode == "dow":
    print(pt.isoweekday())
else:
    sys.exit(1)
PY
}

pacific_day() {
  _pacific_query "day" "${1:-}"
}

pacific_dow() {
  _pacific_query "dow" "${1:-}"
}

is_pacific_friday() {
  local dow
  dow="$(pacific_dow "${1:-}")"
  if [[ "${dow}" == "5" ]]; then
    printf 'true\n'
    return 0
  fi
  printf 'false\n'
  return 1
}

# 依附錄 E 回傳各角色每日額度上限（一般日 vs 太平洋週五出題日）
role_daily_cap() {
  local role="$1"
  local at_iso="${2:-}"
  local dow
  dow="$(pacific_dow "${at_iso}")"

  case "${role}" in
    "筆記架構師"|"note-architect"|"B-筆記架構")
      printf '8\n'
      ;;
    "模擬考出題官"|"exam-maker"|"C-模擬出題")
      printf '6\n'
      ;;
    "補跑與重試"|"executive-officer"|"D-執行官結算"|"reg-collector"|"A-法規搜集")
      if [[ "${dow}" == "5" ]]; then
        printf '3\n'
      else
        printf '4\n'
      fi
      ;;
    "GAS 每週出題"|"gas-generate")
      if [[ "${dow}" == "5" ]]; then
        printf '1\n'
      else
        printf '0\n'
      fi
      ;;
    *)
      printf '[ERROR] 未知的額度角色：%s\n' "${role}" >&2
      return 1
      ;;
  esac
}

main() {
  local cmd="${1:-day}"
  shift || true

  local at_iso=""
  local role=""
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --at)
        at_iso="${2:-}"
        shift 2
        ;;
      *)
        if [[ -z "${role}" ]]; then
          role="$1"
        fi
        shift
        ;;
    esac
  done

  case "${cmd}" in
    day) pacific_day "${at_iso}" ;;
    dow) pacific_dow "${at_iso}" ;;
    is-friday) is_pacific_friday "${at_iso}" ;;
    cap)
      if [[ -z "${role}" ]]; then
        printf '[ERROR] cap 指令需指定角色名稱\n' >&2
        exit 1
      fi
      role_daily_cap "${role}" "${at_iso}"
      ;;
    *)
      printf '用法：%s [day|dow|is-friday|cap <角色>] [--at <ISO8601>]\n' "$0" >&2
      exit 1
      ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  main "$@"
fi
