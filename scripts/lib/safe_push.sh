#!/usr/bin/env bash
# 安全推送腳本（W1-09）
# 規則：先 git pull --rebase，最多重試 2 次；衝突或失敗即中止回報，嚴禁強制推送。
set -euo pipefail

DRY_RUN="${DRY_RUN:-true}"
SAFE_PUSH_MAX_RETRIES="${SAFE_PUSH_MAX_RETRIES:-2}"
SAFE_PUSH_REMOTE="${SAFE_PUSH_REMOTE:-origin}"
SAFE_PUSH_BRANCH="${SAFE_PUSH_BRANCH:-}"

main() {
  local remote="${SAFE_PUSH_REMOTE}"
  local branch="${SAFE_PUSH_BRANCH}"

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --remote) remote="${2:-}"; shift 2 ;;
      --branch) branch="${2:-}"; shift 2 ;;
      *)
        printf '[ERROR] 未知參數：%s\n' "$1" >&2
        exit 1
        ;;
    esac
  done

  if [[ -z "${branch}" ]]; then
    branch="$(git rev-parse --abbrev-ref HEAD)"
  fi

  if [[ "${branch}" == "HEAD" ]]; then
    printf '[ERROR] 目前為 detached HEAD，禁止推送。\n' >&2
    exit 1
  fi

  local attempt=0
  local max_attempts=$((SAFE_PUSH_MAX_RETRIES + 1))

  while [[ "${attempt}" -lt "${max_attempts}" ]]; do
    attempt=$((attempt + 1))
    printf '[SAFE_PUSH] 第 %d/%d 次嘗試：拉取並 rebase（%s/%s）\n' \
      "${attempt}" "${max_attempts}" "${remote}" "${branch}"

    if ! git pull --rebase "${remote}" "${branch}"; then
      printf '[ERROR] git pull --rebase 發生衝突或失敗，執行 rebase --abort 並中止（絕不強制推送）。\n' >&2
      git rebase --abort 2>/dev/null || true
      exit 1
    fi

    if [[ "${DRY_RUN}" == "true" ]]; then
      printf '[DRY_RUN] safe_push 驗證完成，模擬模式不執行真實 git push（%s/%s）。\n' \
        "${remote}" "${branch}"
      exit 0
    fi

    if git push "${remote}" "${branch}"; then
      printf '[SAFE_PUSH] 推送成功（%s/%s）。\n' "${remote}" "${branch}"
      exit 0
    fi

    if [[ "${attempt}" -lt "${max_attempts}" ]]; then
      printf '[WARN] git push 失敗，準備重試（%d/%d）...\n' "${attempt}" "${SAFE_PUSH_MAX_RETRIES}" >&2
    fi
  done

  printf '[ERROR] 推送重試 %d 次後仍失敗，安全中止（絕不強制推送）。\n' "${SAFE_PUSH_MAX_RETRIES}" >&2
  exit 1
}

main "$@"
