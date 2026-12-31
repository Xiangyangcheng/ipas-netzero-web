#!/usr/bin/env bash
# 額度閘門（W1-05，契約見附錄 E）
# 預設 DRY_RUN=true 不向 GAS Web App 登記；遠端失敗逾時（5 秒、重試 1 次）自動切換保底配額。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="${HERMES_REPO_ROOT:-$(cd "${SCRIPT_DIR}/../.." && pwd)}"
DRY_RUN="${DRY_RUN:-true}"
QUOTA_TIMEOUT_SEC="${QUOTA_TIMEOUT_SEC:-5}"
QUOTA_MAX_RETRIES="${QUOTA_MAX_RETRIES:-1}"
RUNLOG_DIR="${RUNLOG_DIR:-${REPO_ROOT}/00_Meta/runlog}"
QUOTA_STATE_DIR="${QUOTA_STATE_DIR:-${TMPDIR:-/tmp}/hermes_quota_state}"

# shellcheck source=scripts/lib/pacific_day.sh
source "${SCRIPT_DIR}/pacific_day.sh"

_generate_request_id() {
  python3 - <<'PY'
import uuid
print(f"req-{uuid.uuid4().hex[:16]}")
PY
}

# 從 repo 內 runlog 計算指定角色於當日太平洋額度日已消耗的呼叫次數
_count_runlog_used_today() {
  local target_role="$1"
  local today_pt="$2"

  python3 - "${RUNLOG_DIR}" "${target_role}" "${today_pt}" <<'PY'
import csv
import sys
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

runlog_dir = Path(sys.argv[1])
target_role = sys.argv[2]
today_pt = sys.argv[3]
pt_tz = ZoneInfo("America/Los_Angeles")

role_aliases = {
    "筆記架構師": {"筆記架構師", "note-architect", "B-筆記架構"},
    "模擬考出題官": {"模擬考出題官", "exam-maker", "C-模擬出題"},
    "補跑與重試": {"補跑與重試", "executive-officer", "D-執行官結算", "reg-collector", "A-法規搜集"},
    "GAS 每週出題": {"GAS 每週出題", "gas-generate"},
}
accepted = role_aliases.get(target_role, {target_role})

total = 0
if runlog_dir.is_dir():
    for path in sorted(runlog_dir.glob("*.tsv")):
        try:
            with path.open("r", encoding="utf-8") as fp:
                reader = csv.reader(fp, delimiter="\t")
                for row in reader:
                    if not row or len(row) < 6:
                        continue
                    ts_raw = row[0].strip()
                    if ts_raw.lower() in {"timestamp", "time", "時間", "ts_utc"}:
                        continue
                    role_val = row[1].strip()
                    calls_raw = row[3].strip()
                    try:
                        ts_norm = ts_raw[:-1] + "+00:00" if ts_raw.endswith("Z") else ts_raw
                        dt = datetime.fromisoformat(ts_norm)
                        if dt.tzinfo is None:
                            dt = dt.replace(tzinfo=timezone.utc)
                        row_pt = dt.astimezone(pt_tz).strftime("%Y-%m-%d")
                    except ValueError:
                        continue
                    if row_pt == today_pt and role_val in accepted:
                        try:
                            total += int(calls_raw)
                        except ValueError:
                            pass
        except OSError:
            continue
print(total)
PY
}

# 從 repo 內 runlog 計算所有角色於當日太平洋額度日合計已消耗的呼叫次數
_count_all_roles_used_today() {
  local today_pt="$1"

  python3 - "${RUNLOG_DIR}" "${today_pt}" <<'PY'
import csv
import sys
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

runlog_dir = Path(sys.argv[1])
today_pt = sys.argv[2]
pt_tz = ZoneInfo("America/Los_Angeles")

total = 0
if runlog_dir.is_dir():
    for path in sorted(runlog_dir.glob("*.tsv")):
        try:
            with path.open("r", encoding="utf-8") as fp:
                reader = csv.reader(fp, delimiter="\t")
                for row in reader:
                    if not row or len(row) < 6:
                        continue
                    ts_raw = row[0].strip()
                    if ts_raw.lower() in {"timestamp", "time", "時間", "ts_utc"}:
                        continue
                    calls_raw = row[3].strip()
                    try:
                        ts_norm = ts_raw[:-1] + "+00:00" if ts_raw.endswith("Z") else ts_raw
                        dt = datetime.fromisoformat(ts_norm)
                        if dt.tzinfo is None:
                            dt = dt.replace(tzinfo=timezone.utc)
                        row_pt = dt.astimezone(pt_tz).strftime("%Y-%m-%d")
                    except ValueError:
                        continue
                    if row_pt == today_pt:
                        try:
                            total += int(calls_raw)
                        except ValueError:
                            pass
        except OSError:
            continue
print(total)
PY
}

_is_critical_role() {
  local role="$1"
  case "${role}" in
    "補跑與重試"|"executive-officer"|"D-執行官結算"|"reg-collector"|"A-法規搜集"|"GAS 每週出題"|"gas-generate")
      return 0
      ;;
    *)
      return 1
      ;;
  esac
}

# 向 GAS Web App 發送 JSON 請求（逾時 5 秒、重試 1 次，不印出 token）
_post_gas() {
  local payload="$1"
  local url="${GAS_QUOTA_URL:-}"
  local token="${GAS_QUOTA_TOKEN:-}"

  if [[ -n "${QUOTA_MOCK_RESPONSE:-}" ]]; then
    if [[ "${QUOTA_MOCK_RESPONSE}" == "TIMEOUT" ]]; then
      return 1
    fi
    printf '%s\n' "${QUOTA_MOCK_RESPONSE}"
    return 0
  fi

  if [[ -z "${url}" || -z "${token}" ]]; then
    return 1
  fi

  local body
  body="$(python3 - "${payload}" "${token}" <<'PY'
import json
import sys

obj = json.loads(sys.argv[1])
obj["token"] = sys.argv[2]
print(json.dumps(obj, ensure_ascii=False))
PY
)"

  local attempt=0
  local resp=""
  while [[ "${attempt}" -le "${QUOTA_MAX_RETRIES}" ]]; do
    attempt=$((attempt + 1))
    if resp="$(curl -fsS --max-time "${QUOTA_TIMEOUT_SEC}" \
      -X POST \
      -H "Content-Type: application/json" \
      -d "${body}" \
      "${url}" 2>/dev/null)"; then
      if python3 - "${resp}" <<'PY' >/dev/null 2>&1
import json, sys
data = json.loads(sys.argv[1])
assert isinstance(data, dict)
PY
      then
        printf '%s\n' "${resp}"
        return 0
      fi
    fi
  done
  return 1
}

_fallback_reserve() {
  local role="$1"
  local n="$2"
  local req_id="$3"
  local today_pt
  today_pt="$(pacific_day "${QUOTA_AT_ISO:-}")"

  local exhausted_flag="${QUOTA_STATE_DIR}/daily_exhausted_${today_pt}"
  if [[ -f "${exhausted_flag}" ]]; then
    printf '{"ok":false,"granted":0,"mode":"fallback","reason":"daily_exhausted","circuit_state":"daily_exhausted","day":"%s","request_id":"%s"}\n' \
      "${today_pt}" "${req_id}"
    return 2
  fi

  local breaker_flag="${QUOTA_STATE_DIR}/circuit_breaker_${today_pt}"
  local total_used_today
  total_used_today="$(_count_all_roles_used_today "${today_pt}")"

  local full_cap
  full_cap="$(role_daily_cap "${role}" "${QUOTA_AT_ISO:-}")"
  local fallback_cap=$((full_cap / 2))
  local used_today
  used_today="$(_count_runlog_used_today "${role}" "${today_pt}")"

  if [[ -f "${breaker_flag}" ]] || (( total_used_today >= 19 )) || (( total_used_today + n > 19 )); then
    if (( total_used_today >= 19 )); then
      mkdir -p "${QUOTA_STATE_DIR}"
      : > "${breaker_flag}"
    fi
    printf '[CRITICAL][QUOTA_GATE] reason=circuit_breaker_95 total_used=%d n=%d day=%s\n' \
      "${total_used_today}" "${n}" "${today_pt}" >&2
    printf '{"ok":false,"granted":0,"remaining_role":0,"mode":"fallback","reason":"circuit_breaker_95","circuit_state":"open_95","tripped_95":true,"warn_90":true,"day":"%s","request_id":"%s"}\n' \
      "${today_pt}" "${req_id}"
    return 2
  fi

  local emergency_lc
  emergency_lc="$(printf '%s' "${QUOTA_EMERGENCY:-0}" | tr '[:upper:]' '[:lower:]')"
  local is_emergency=0
  case "${emergency_lc}" in
    1|true|yes) is_emergency=1 ;;
  esac

  if (( total_used_today >= 18 )) || (( total_used_today + n > 18 )); then
    if (( is_emergency == 1 )) && _is_critical_role "${role}" && (( full_cap > 0 )) && (( total_used_today + n <= 19 )) && (( n == 1 )); then
      printf '[WARN][QUOTA_GATE] reason=emergency_buffer_used total_used=%d role=%s day=%s\n' \
        "${total_used_today}" "${role}" "${today_pt}" >&2
      printf '{"ok":true,"granted":%d,"remaining_role":0,"mode":"fallback","emergency_buffer_used":true,"circuit_state":"open_95","warn_90":true,"tripped_95":true,"day":"%s","request_id":"%s"}\n' \
        "${n}" "${today_pt}" "${req_id}"
      return 0
    fi
    printf '[WARN][QUOTA_GATE] reason=throttled_90 total_used=%d n=%d role=%s day=%s\n' \
      "${total_used_today}" "${n}" "${role}" "${today_pt}" >&2
    printf '{"ok":false,"granted":0,"remaining_role":0,"mode":"fallback","reason":"throttled_90","circuit_state":"throttled_90","warn_90":true,"tripped_95":false,"day":"%s","request_id":"%s"}\n' \
      "${today_pt}" "${req_id}"
    return 2
  fi

  if (( used_today + n <= fallback_cap )); then
    local rem=$((fallback_cap - used_today - n))
    printf '{"ok":true,"granted":%d,"remaining_role":%d,"mode":"fallback","circuit_state":"normal","warn_90":false,"tripped_95":false,"day":"%s","request_id":"%s"}\n' \
      "${n}" "${rem}" "${today_pt}" "${req_id}"
    return 0
  fi

  printf '{"ok":false,"granted":0,"remaining_role":0,"mode":"fallback","reason":"fallback_cap_exceeded","circuit_state":"normal","day":"%s","request_id":"%s"}\n' \
    "${today_pt}" "${req_id}"
  return 2
}

cmd_reserve() {
  local role="${1:-}"
  local n="${2:-1}"
  local req_id="${3:-}"

  if [[ -z "${role}" ]]; then
    printf '[ERROR] reserve 需提供角色名稱\n' >&2
    exit 1
  fi
  if [[ -z "${req_id}" ]]; then
    req_id="$(_generate_request_id)"
  fi

  local today_pt
  today_pt="$(pacific_day "${QUOTA_AT_ISO:-}")"

  if [[ "${DRY_RUN}" == "true" ]]; then
    printf '{"ok":true,"dry_run":true,"granted":%d,"mode":"dry_run","day":"%s","request_id":"%s"}\n' \
      "${n}" "${today_pt}" "${req_id}"
    return 0
  fi

  local payload
  payload="$(python3 - "${req_id}" "${role}" "${n}" "${QUOTA_EMERGENCY:-0}" <<'PY'
import json, sys
obj = {
    "action": "reserve",
    "request_id": sys.argv[1],
    "role": sys.argv[2],
    "n": int(sys.argv[3]),
}
if str(sys.argv[4]).lower() in {"1", "true", "yes"}:
    obj["emergency"] = True
print(json.dumps(obj, ensure_ascii=False))
PY
)"

  local resp=""
  if resp="$(_post_gas "${payload}")"; then
    printf '%s\n' "${resp}"
    if python3 - "${resp}" <<'PY'
import json, sys
data = json.loads(sys.argv[1])
reason = str(data.get("reason", ""))
if reason in {"throttled_90", "circuit_breaker_95"}:
    level = "CRITICAL" if reason == "circuit_breaker_95" else "WARN"
    sys.stderr.write(
        f"[{level}][QUOTA_GATE] reason={reason} circuit_state={data.get('circuit_state', '')} "
        f"usage_ratio={data.get('usage_ratio', '')} day={data.get('day', '')}\n"
    )
    sys.exit(2)
sys.exit(0 if data.get("ok") is True and int(data.get("granted", 0)) > 0 else 2)
PY
    then
      return 0
    fi
    return 2
  fi

  printf '[WARN] GAS 額度閘門無回應或未設定，改用保底配額（角色上限一半）\n' >&2
  _fallback_reserve "${role}" "${n}" "${req_id}"
}

cmd_report() {
  local req_id="${1:-}"
  local outcome="${2:-}"

  if [[ -z "${req_id}" || -z "${outcome}" ]]; then
    printf '[ERROR] report 需提供 request_id 與 outcome\n' >&2
    exit 1
  fi

  case "${outcome}" in
    ok|rate_limited|daily_exhausted) ;;
    *)
      printf '[ERROR] 無效的 outcome：%s（允許：ok、rate_limited、daily_exhausted）\n' "${outcome}" >&2
      exit 1
      ;;
  esac

  local today_pt
  today_pt="$(pacific_day "${QUOTA_AT_ISO:-}")"

  if [[ "${DRY_RUN}" == "true" ]]; then
    printf '{"ok":true,"dry_run":true,"action":"report","request_id":"%s","outcome":"%s","day":"%s"}\n' \
      "${req_id}" "${outcome}" "${today_pt}"
    return 0
  fi

  if [[ "${outcome}" == "daily_exhausted" ]]; then
    mkdir -p "${QUOTA_STATE_DIR}"
    : > "${QUOTA_STATE_DIR}/daily_exhausted_${today_pt}"
  fi

  local payload
  payload="$(python3 - "${req_id}" "${outcome}" <<'PY'
import json, sys
print(json.dumps({
    "action": "report",
    "request_id": sys.argv[1],
    "outcome": sys.argv[2],
}, ensure_ascii=False))
PY
)"

  local resp=""
  if resp="$(_post_gas "${payload}")"; then
    printf '%s\n' "${resp}"
    return 0
  fi

  printf '{"ok":true,"mode":"fallback","action":"report","request_id":"%s","outcome":"%s","day":"%s"}\n' \
    "${req_id}" "${outcome}" "${today_pt}"
  return 0
}

cmd_status() {
  local today_pt
  today_pt="$(pacific_day "${QUOTA_AT_ISO:-}")"

  if [[ "${DRY_RUN}" == "true" ]]; then
    printf '{"ok":true,"dry_run":true,"action":"status","day":"%s"}\n' "${today_pt}"
    return 0
  fi

  local resp=""
  if resp="$(_post_gas '{"action":"status"}')"; then
    printf '%s\n' "${resp}"
    return 0
  fi

  printf '{"ok":true,"mode":"fallback","day":"%s"}\n' "${today_pt}"
  return 0
}

main() {
  local action="${1:-}"
  shift || true
  case "${action}" in
    reserve) cmd_reserve "$@" ;;
    report) cmd_report "$@" ;;
    status) cmd_status "$@" ;;
    *)
      printf '用法：%s <reserve <角色> [數量] [request_id] | report <request_id> <outcome> | status>\n' "$0" >&2
      exit 1
      ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  main "$@"
fi
