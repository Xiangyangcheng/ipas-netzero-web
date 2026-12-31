#!/usr/bin/env bash
# 統一模型呼叫層（W1-03）
# 所有 LLM 呼叫一律經由本腳本；處理 HTTP 429 指數退避（最多 2 次）與日額度耗盡切換備援。
# 測試必須使用 LLM_MOCK=1，嚴禁呼叫真實 Gemini。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DRY_RUN="${DRY_RUN:-true}"
LLM_MOCK="${LLM_MOCK:-0}"
LLM_MAX_429_RETRIES="${LLM_MAX_429_RETRIES:-2}"
LLM_BACKOFF_BASE_SEC="${LLM_BACKOFF_BASE_SEC:-2}"
LLM_TIMEOUT_SEC="${LLM_TIMEOUT_SEC:-45}"
GEMINI_MODEL="${GEMINI_MODEL:-gemini-2.5-flash}"
GROQ_MODEL="${GROQ_MODEL:-llama-3.3-70b-versatile}"
OPENROUTER_MODEL="${OPENROUTER_MODEL:-google/gemini-2.0-flash-exp:free}"

_write_meta() {
  local meta_file="$1"
  local provider="$2"
  local calls="$3"
  local outcome="$4"
  if [[ -n "${meta_file}" ]]; then
    printf 'provider=%s\ncalls=%s\noutcome=%s\n' "${provider}" "${calls}" "${outcome}" > "${meta_file}"
  fi
}

_report_quota() {
  local req_id="$1"
  local outcome="$2"
  if [[ -n "${req_id}" && -f "${SCRIPT_DIR}/quota_gate.sh" ]]; then
    DRY_RUN="${DRY_RUN}" bash "${SCRIPT_DIR}/quota_gate.sh" report "${req_id}" "${outcome}" >/dev/null || true
  fi
}

_run_mock() {
  local role="$1"
  local output_file="$2"
  local meta_file="$3"
  local req_id="$4"
  local scenario="${LLM_MOCK_SCENARIO:-ok}"

  case "${scenario}" in
    ok)
      printf '# 模擬輸出（%s）\n\n- 模式：LLM_MOCK=1\n- 狀態：ok\n' "${role}" > "${output_file}"
      _write_meta "${meta_file}" "mock-gemini" "1" "ok"
      _report_quota "${req_id}" "ok"
      return 0
      ;;
    429_recover)
      local retries=0
      local delay="${LLM_BACKOFF_BASE_SEC}"
      while [[ "${retries}" -lt 1 ]]; do
        retries=$((retries + 1))
        printf '[WARN] 模擬 HTTP 429 速率限制（第 %d/%d 次退避 %ss）\n' \
          "${retries}" "${LLM_MAX_429_RETRIES}" "${delay}" >&2
        _report_quota "${req_id}" "rate_limited"
        if (( delay > 0 )); then
          sleep "${delay}"
        fi
        delay=$((delay * 2))
      done
      printf '# 模擬輸出（%s，429 退避後成功）\n\n- 重試次數：%d\n' "${role}" "${retries}" > "${output_file}"
      _write_meta "${meta_file}" "mock-gemini" "$((retries + 1))" "ok"
      _report_quota "${req_id}" "ok"
      return 0
      ;;
    429_exhaust)
      local retries=0
      local delay="${LLM_BACKOFF_BASE_SEC}"
      while [[ "${retries}" -lt "${LLM_MAX_429_RETRIES}" ]]; do
        retries=$((retries + 1))
        printf '[WARN] 模擬 HTTP 429 速率限制（第 %d/%d 次退避 %ss）\n' \
          "${retries}" "${LLM_MAX_429_RETRIES}" "${delay}" >&2
        _report_quota "${req_id}" "rate_limited"
        if (( delay > 0 )); then
          sleep "${delay}"
        fi
        delay=$((delay * 2))
      done
      printf '[ERROR] HTTP 429 重試已達上限（%d 次），停止呼叫。\n' "${LLM_MAX_429_RETRIES}" >&2
      _write_meta "${meta_file}" "mock-gemini" "$((retries + 1))" "rate_limited"
      return 42
      ;;
    daily_exhausted)
      printf '[WARN] 模擬 Gemini 每日額度耗盡（daily_exhausted），立即停止 Gemini 並切換備援。\n' >&2
      _report_quota "${req_id}" "daily_exhausted"
      if [[ "${LLM_MOCK_NO_FALLBACK:-0}" == "1" ]]; then
        printf '[ERROR] 無可用備援供應商，當日停止。\n' >&2
        _write_meta "${meta_file}" "mock-gemini" "1" "daily_exhausted"
        return 43
      fi
      local fb="${LLM_MOCK_FALLBACK_PROVIDER:-mock-groq}"
      printf '# 模擬備援輸出（%s）\n\n- 備援供應商：%s\n- 原因：daily_exhausted\n' "${role}" "${fb}" > "${output_file}"
      _write_meta "${meta_file}" "${fb}" "1" "daily_exhausted"
      return 0
      ;;
    corrupt_output)
      : > "${output_file}"
      _write_meta "${meta_file}" "mock-gemini" "1" "ok"
      return 0
      ;;
    *)
      printf '[ERROR] 未知的 LLM_MOCK_SCENARIO：%s\n' "${scenario}" >&2
      return 1
      ;;
  esac
}

_call_fallback_provider() {
  local prompt_text="$1"
  local output_file="$2"
  local meta_file="$3"

  if [[ -n "${GROQ_API_KEY:-}" ]]; then
    local payload
    payload="$(python3 - "${GROQ_MODEL}" "${prompt_text}" <<'PY'
import json, sys
print(json.dumps({
    "model": sys.argv[1],
    "messages": [{"role": "user", "content": sys.argv[2]}],
}, ensure_ascii=False))
PY
)"
    local resp
    if resp="$(curl -fsS --max-time "${LLM_TIMEOUT_SEC}" \
      -X POST "https://api.groq.com/openai/v1/chat/completions" \
      -H "Authorization: Bearer ${GROQ_API_KEY}" \
      -H "Content-Type: application/json" \
      -d "${payload}" 2>/dev/null)"; then
      python3 - "${resp}" "${output_file}" <<'PY'
import json, sys
from pathlib import Path
data = json.loads(sys.argv[1])
text = data["choices"][0]["message"]["content"]
Path(sys.argv[2]).write_text(text, encoding="utf-8")
PY
      _write_meta "${meta_file}" "groq" "1" "ok"
      return 0
    fi
  fi

  if [[ -n "${OPENROUTER_API_KEY:-}" ]]; then
    local payload
    payload="$(python3 - "${OPENROUTER_MODEL}" "${prompt_text}" <<'PY'
import json, sys
print(json.dumps({
    "model": sys.argv[1],
    "messages": [{"role": "user", "content": sys.argv[2]}],
}, ensure_ascii=False))
PY
)"
    local resp
    if resp="$(curl -fsS --max-time "${LLM_TIMEOUT_SEC}" \
      -X POST "https://openrouter.ai/api/v1/chat/completions" \
      -H "Authorization: Bearer ${OPENROUTER_API_KEY}" \
      -H "Content-Type: application/json" \
      -d "${payload}" 2>/dev/null)"; then
      python3 - "${resp}" "${output_file}" <<'PY'
import json, sys
from pathlib import Path
data = json.loads(sys.argv[1])
text = data["choices"][0]["message"]["content"]
Path(sys.argv[2]).write_text(text, encoding="utf-8")
PY
      _write_meta "${meta_file}" "openrouter" "1" "ok"
      return 0
    fi
  fi

  return 43
}

_call_gemini_live() {
  local prompt_text="$1"
  local output_file="$2"
  local meta_file="$3"
  local req_id="$4"

  if [[ -z "${GEMINI_API_KEY:-}" ]]; then
    printf '[ERROR] 未設定環境變數 GEMINI_API_KEY，無法執行真實模型呼叫。\n' >&2
    _write_meta "${meta_file}" "gemini" "0" "missing_key"
    return 1
  fi

  local payload
  payload="$(python3 - "${prompt_text}" <<'PY'
import json, sys
print(json.dumps({
    "contents": [{"parts": [{"text": sys.argv[1]}]}],
}, ensure_ascii=False))
PY
)"

  local url="https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent"
  local retries=0
  local calls=0
  local delay="${LLM_BACKOFF_BASE_SEC}"
  local tmp_body
  tmp_body="$(mktemp)"
  trap 'rm -f "${tmp_body}"' RETURN

  while true; do
    calls=$((calls + 1))
    local http_code="000"
    http_code="$(curl -sS --max-time "${LLM_TIMEOUT_SEC}" \
      -o "${tmp_body}" -w "%{http_code}" \
      -X POST "${url}" \
      -H "x-goog-api-key: ${GEMINI_API_KEY}" \
      -H "Content-Type: application/json" \
      -d "${payload}" || printf '000')"

    if [[ "${http_code}" == "200" ]]; then
      python3 - "${tmp_body}" "${output_file}" <<'PY'
import json, sys
from pathlib import Path
data = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
parts = data["candidates"][0]["content"]["parts"]
text = "".join(p.get("text", "") for p in parts)
Path(sys.argv[2]).write_text(text, encoding="utf-8")
PY
      _write_meta "${meta_file}" "gemini" "${calls}" "ok"
      _report_quota "${req_id}" "ok"
      return 0
    fi

    if [[ "${http_code}" == "429" ]]; then
      if grep -qiE "daily|per_day|GenerateRequestsPerDay" "${tmp_body}" 2>/dev/null; then
        printf '[WARN] Gemini 每日額度耗盡（HTTP 429 daily_exhausted），切換備援供應商。\n' >&2
        _report_quota "${req_id}" "daily_exhausted"
        if _call_fallback_provider "${prompt_text}" "${output_file}" "${meta_file}"; then
          return 0
        fi
        _write_meta "${meta_file}" "gemini" "${calls}" "daily_exhausted"
        return 43
      fi

      _report_quota "${req_id}" "rate_limited"
      if [[ "${retries}" -lt "${LLM_MAX_429_RETRIES}" ]]; then
        retries=$((retries + 1))
        printf '[WARN] Gemini HTTP 429 速率限制，第 %d/%d 次退避 %ss。\n' \
          "${retries}" "${LLM_MAX_429_RETRIES}" "${delay}" >&2
        sleep "${delay}"
        delay=$((delay * 2))
        continue
      fi

      printf '[ERROR] Gemini HTTP 429 重試已達上限（%d 次）。\n' "${LLM_MAX_429_RETRIES}" >&2
      _write_meta "${meta_file}" "gemini" "${calls}" "rate_limited"
      return 42
    fi

    printf '[ERROR] Gemini API 呼叫失敗（HTTP %s）。\n' "${http_code}" >&2
    _write_meta "${meta_file}" "gemini" "${calls}" "http_${http_code}"
    return 1
  done
}

main() {
  local role="unknown"
  local prompt_file=""
  local prompt_text=""
  local output_file=""
  local meta_file=""
  local req_id=""

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --role) role="${2:-}"; shift 2 ;;
      --prompt-file) prompt_file="${2:-}"; shift 2 ;;
      --prompt) prompt_text="${2:-}"; shift 2 ;;
      --output) output_file="${2:-}"; shift 2 ;;
      --meta) meta_file="${2:-}"; shift 2 ;;
      --request-id) req_id="${2:-}"; shift 2 ;;
      *)
        printf '[ERROR] 未知參數：%s\n' "$1" >&2
        exit 1
        ;;
    esac
  done

  if [[ -z "${output_file}" ]]; then
    printf '[ERROR] 必須指定 --output <路徑>\n' >&2
    exit 1
  fi

  if [[ -n "${prompt_file}" && -f "${prompt_file}" ]]; then
    prompt_text="$(cat "${prompt_file}")"
  fi
  if [[ -z "${prompt_text}" ]]; then
    prompt_text="角色 ${role} 預設任務"
  fi

  if [[ "${LLM_MOCK}" == "1" ]]; then
    _run_mock "${role}" "${output_file}" "${meta_file}" "${req_id}"
    return $?
  fi

  if [[ "${DRY_RUN}" == "true" ]]; then
    printf '# DRY_RUN 模擬輸出（%s）\n\n未呼叫真實模型。\n' "${role}" > "${output_file}"
    _write_meta "${meta_file}" "dry-run" "0" "dry_run"
    return 0
  fi

  _call_gemini_live "${prompt_text}" "${output_file}" "${meta_file}" "${req_id}"
}

main "$@"
