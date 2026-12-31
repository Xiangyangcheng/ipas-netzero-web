#!/usr/bin/env bash
# Hermes 單次任務執行器（W1-03、W1-10）
# 統一經由 scripts/lib/llm_call.sh 呼叫模型，輸出先寫暫存區經 quarantine.sh 檢核，並寫入獨立 runlog TSV。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="${HERMES_REPO_ROOT:-$(cd "${SCRIPT_DIR}/.." && pwd)}"
DRY_RUN="${DRY_RUN:-true}"
LLM_MOCK="${LLM_MOCK:-0}"
RUNLOG_DIR="${RUNLOG_DIR:-${REPO_ROOT}/00_Meta/runlog}"
REJECTED_DIR="${REJECTED_DIR:-${REPO_ROOT}/01_Inbox_Raw/_rejected}"
STAGING_DIR=""
META_FILE=""

trap '[[ -n "${STAGING_DIR:-}" ]] && rm -rf "${STAGING_DIR}"; [[ -n "${META_FILE:-}" ]] && rm -f "${META_FILE}"; true' EXIT

_check_kill_switch() {
  if [[ -f "${REPO_ROOT}/.hermes/DISABLED" ]]; then
    printf '[STOPPED] 偵測到自動停機旗標 %s/.hermes/DISABLED，中止執行。\n' "${REPO_ROOT}"
    exit 0
  fi
  if [[ "${HERMES_ENABLED:-true}" != "true" ]]; then
    printf '[STOPPED] HERMES_ENABLED=%s（非 true），中止執行。\n' "${HERMES_ENABLED:-}"
    exit 0
  fi
}

_write_runlog() {
  local role_slug="$1"
  local provider="$2"
  local calls="$3"
  local duration_sec="$4"
  local result="$5"

  local now_utc
  now_utc="$(date -u "+%Y-%m-%dT%H:%M:%SZ")"
  local day_compact
  day_compact="$(date -u "+%Y%m%d")"
  local time_compact
  time_compact="$(date -u "+%H%M%S")"
  local safe_role
  safe_role="$(printf '%s' "${role_slug}" | tr -c 'A-Za-z0-9_-' '_')"
  local log_line
  log_line="$(printf '%s\t%s\t%s\t%s\t%s\t%s' \
    "${now_utc}" "${role_slug}" "${provider}" "${calls}" "${duration_sec}" "${result}")"

  if [[ "${DRY_RUN}" == "true" ]]; then
    printf '[DRY_RUN][RUNLOG] %s\n' "${log_line}"
    return 0
  fi

  mkdir -p "${RUNLOG_DIR}"
  local log_file="${RUNLOG_DIR}/${day_compact}-${safe_role}-${time_compact}.tsv"
  {
    printf '時間\t角色\t供應商\t呼叫次數\t耗時秒數\t結果\n'
    printf '%s\n' "${log_line}"
  } > "${log_file}"
  printf '[RUNLOG] 已寫入 %s\n' "${log_file}"
}

main() {
  _check_kill_switch

  local role="unknown"
  local skill="unknown"
  local quota_role="補跑與重試"
  local req_id=""
  local target_dir="${REPO_ROOT}/01_Inbox_Raw"
  local prompt_file=""

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --role) role="${2:-}"; shift 2 ;;
      --skill) skill="${2:-}"; shift 2 ;;
      --quota-role) quota_role="${2:-}"; shift 2 ;;
      --request-id) req_id="${2:-}"; shift 2 ;;
      --target-dir) target_dir="${2:-}"; shift 2 ;;
      --prompt-file) prompt_file="${2:-}"; shift 2 ;;
      *)
        printf '[ERROR] 未知參數：%s\n' "$1" >&2
        exit 1
        ;;
    esac
  done

  if [[ "${target_dir}" != /* ]]; then
    target_dir="${REPO_ROOT}/${target_dir}"
  fi

  local start_epoch
  start_epoch="$(date +%s)"

  STAGING_DIR="$(mktemp -d)"
  META_FILE="$(mktemp)"

  local out_stamp
  out_stamp="$(date -u "+%Y%m%d_%H%M%S")"
  local staged_output="${STAGING_DIR}/${out_stamp}_${skill}.md"

  local llm_rc=0
  if ! DRY_RUN="${DRY_RUN}" LLM_MOCK="${LLM_MOCK}" bash "${REPO_ROOT}/scripts/lib/llm_call.sh" \
    --role "${role}" \
    --prompt-file "${prompt_file}" \
    --output "${staged_output}" \
    --meta "${META_FILE}" \
    --request-id "${req_id}"; then
    llm_rc=$?
  fi

  local provider="unknown"
  local calls="0"
  local outcome="error"
  if [[ -f "${META_FILE}" ]]; then
    while IFS='=' read -r k v; do
      case "${k}" in
        provider) provider="${v}" ;;
        calls) calls="${v}" ;;
        outcome) outcome="${v}" ;;
      esac
    done < "${META_FILE}"
  fi

  local final_rc=0
  local result_label="${outcome}"
  if [[ "${llm_rc}" -ne 0 ]]; then
    final_rc="${llm_rc}"
    result_label="llm_error_${outcome}"
  else
    if ! DRY_RUN="${DRY_RUN}" bash "${REPO_ROOT}/scripts/lib/quarantine.sh" \
      "${STAGING_DIR}" "${target_dir}" "${REJECTED_DIR}"; then
      final_rc=1
      result_label="quarantine_rejected"
    else
      result_label="ok"
    fi
  fi

  local end_epoch
  end_epoch="$(date +%s)"
  local duration_sec=$((end_epoch - start_epoch))
  if (( duration_sec < 1 )); then
    duration_sec=1
  fi

  _write_runlog "${quota_role}" "${provider}" "${calls}" "${duration_sec}" "${result_label}"
  exit "${final_rc}"
}

main "$@"
