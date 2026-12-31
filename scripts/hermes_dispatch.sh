#!/usr/bin/env bash
# Hermes 團隊分派器（W1-04）
# 執行順序：停機檢查 -> 角色/技能映射與存在驗證 -> 分鐘預算檢查 -> 額度閘門 -> 執行 hermes_run.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="${HERMES_REPO_ROOT:-$(cd "${SCRIPT_DIR}/.." && pwd)}"

ROLE="${1:-reg-collector}"
MAX_RETRIES="${HERMES_MAX_RETRIES:-2}"
TIMEOUT_SEC="${HERMES_TIMEOUT_SEC:-45}"
DRY_RUN="${DRY_RUN:-true}"
LLM_MOCK="${LLM_MOCK:-0}"
HERMES_SKILLS_DIR="${HERMES_SKILLS_DIR:-${REPO_ROOT}/.hermes/skills}"
RUNLOG_DIR="${RUNLOG_DIR:-${REPO_ROOT}/00_Meta/runlog}"

export HERMES_REPO_ROOT="${REPO_ROOT}"
export DRY_RUN
export LLM_MOCK
export LLM_MAX_429_RETRIES="${MAX_RETRIES}"
export LLM_TIMEOUT_SEC="${TIMEOUT_SEC}"
export RUNLOG_DIR

printf '[%s UTC | %s] 啟動 Hermes 分派器 | 角色=%s | DRY_RUN=%s | LLM_MOCK=%s | MAX_RETRIES=%s | TIMEOUT=%ss\n' \
  "$(date -u "+%Y-%m-%dT%H:%M:%SZ")" \
  "$(TZ="Asia/Taipei" date "+%Y-%m-%d %H:%M:%S %Z")" \
  "${ROLE}" "${DRY_RUN}" "${LLM_MOCK}" "${MAX_RETRIES}" "${TIMEOUT_SEC}"

# 1. 停機開關檢查（W1-08 / W1-11 / W1-12）
if [[ -f "${REPO_ROOT}/.hermes/DISABLED" ]]; then
  printf '[DISABLED] 偵測到停機旗標 %s/.hermes/DISABLED，安全中止。\n' "${REPO_ROOT}"
  exit 0
fi

if [[ "${HERMES_ENABLED:-true}" != "true" ]]; then
  printf '[DISABLED] HERMES_ENABLED=%s（非 true），安全中止。\n' "${HERMES_ENABLED:-}"
  exit 0
fi

# 2. 角色名稱對應（相容既有 workflow 選項與附錄 E 額度角色）
SKILL=""
QUOTA_ROLE=""
TARGET_DIR=""
IS_CRITICAL="false"

case "${ROLE}" in
  "reg-collector"|"A-法規搜集")
    SKILL="reg-collector"
    QUOTA_ROLE="補跑與重試"
    TARGET_DIR="01_Inbox_Raw"
    IS_CRITICAL="false"
    ;;
  "B-筆記架構"|"note-architect"|"筆記架構師")
    SKILL="note-architect"
    QUOTA_ROLE="筆記架構師"
    TARGET_DIR="02_Structured_Notes"
    IS_CRITICAL="false"
    ;;
  "C-模擬出題"|"exam-maker"|"模擬考出題官")
    SKILL="exam-maker"
    QUOTA_ROLE="模擬考出題官"
    TARGET_DIR="03_Mock_Exams"
    IS_CRITICAL="false"
    ;;
  "D-執行官結算"|"executive-officer"|"補跑與重試")
    SKILL="executive-officer"
    QUOTA_ROLE="補跑與重試"
    TARGET_DIR="00_Meta/runlog"
    IS_CRITICAL="true"
    ;;
  *)
    SKILL="${ROLE}"
    QUOTA_ROLE="補跑與重試"
    TARGET_DIR="01_Inbox_Raw"
    IS_CRITICAL="false"
    ;;
esac

# 3. 呼叫模型前強制驗證技能存在（W1-04：防止 unknown_skill）
SKILL_FILE="${HERMES_SKILLS_DIR}/${SKILL}.md"
if [[ ! -s "${SKILL_FILE}" ]]; then
  printf '[ERROR] unknown_skill: 找不到技能 '\''%s'\''（預期路徑：%s）。已中止，不消耗額度。\n' \
    "${SKILL}" "${SKILL_FILE}" >&2
  exit 3
fi

# 4. Actions 分鐘預算檢查（W1-11）
if [[ -f "${REPO_ROOT}/scripts/lib/minutes_ledger.py" ]]; then
  ledger_rc=0
  if ! python3 "${REPO_ROOT}/scripts/lib/minutes_ledger.py" \
    --runlog-dir "${RUNLOG_DIR}" \
    --role "${SKILL}" \
    --critical "${IS_CRITICAL}" \
    --disabled-flag "${REPO_ROOT}/.hermes/DISABLED" \
    --dry-run "${DRY_RUN}"; then
    ledger_rc=$?
  fi
  if [[ "${ledger_rc}" -eq 10 ]]; then
    printf '[BUDGET_SKIP] 當月分鐘預算達 90%%，略過非關鍵角色 %s。\n' "${SKILL}"
    exit 0
  elif [[ "${ledger_rc}" -eq 20 ]]; then
    printf '[BUDGET_STOP] 當月分鐘預算達 95%%，已停機中止。\n'
    exit 0
  elif [[ "${ledger_rc}" -ne 0 ]]; then
    printf '[ERROR] minutes_ledger.py 執行異常（rc=%d）。\n' "${ledger_rc}" >&2
    exit "${ledger_rc}"
  fi
fi

# 5. 額度閘門登記（W1-05；遇到 HTTP 429 / quota_deferred / rate_limit 不做無效重試）
REQUEST_ID="$(python3 - <<'PY'
import uuid
print(f"req-{uuid.uuid4().hex[:16]}")
PY
)"

quota_rc=0
if ! bash "${REPO_ROOT}/scripts/lib/quota_gate.sh" reserve "${QUOTA_ROLE}" 1 "${REQUEST_ID}"; then
  quota_rc=$?
fi

if [[ "${quota_rc}" -eq 2 ]]; then
  printf '[QUOTA_DEFERRED] 角色 %s（%s）今日額度不足，安全延後，不執行 429 無效重試。\n' \
    "${ROLE}" "${QUOTA_ROLE}"
  exit 0
elif [[ "${quota_rc}" -ne 0 ]]; then
  printf '[ERROR] 額度閘門異常（rc=%d），安全中止。\n' "${quota_rc}" >&2
  exit 1
fi

# 6. 執行核心任務（統一經由 hermes_run.sh -> llm_call.sh -> quarantine.sh）
bash "${REPO_ROOT}/scripts/hermes_run.sh" \
  --role "${ROLE}" \
  --skill "${SKILL}" \
  --quota-role "${QUOTA_ROLE}" \
  --request-id "${REQUEST_ID}" \
  --target-dir "${TARGET_DIR}" \
  --prompt-file "${SKILL_FILE}"
