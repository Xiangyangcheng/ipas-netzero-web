#!/usr/bin/env bash
# 模型輸出隔離閘門（W1-07）
# 檢查暫存目錄中的模型產出：非空、合法 UTF-8、單檔 <= 50KB、單次 <= 20 檔。
# 通過才移入正式路徑，否則移至 01_Inbox_Raw/_rejected/ 並記錄原因。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="${HERMES_REPO_ROOT:-$(cd "${SCRIPT_DIR}/../.." && pwd)}"
DRY_RUN="${DRY_RUN:-true}"
QUARANTINE_MAX_BYTES="${QUARANTINE_MAX_BYTES:-51200}"
QUARANTINE_MAX_FILES="${QUARANTINE_MAX_FILES:-20}"

main() {
  local staging_dir="${1:-}"
  local target_dir="${2:-}"
  local rejected_dir="${3:-${REPO_ROOT}/01_Inbox_Raw/_rejected}"

  if [[ -z "${staging_dir}" || -z "${target_dir}" ]]; then
    printf '用法：%s <暫存目錄> <目標目錄> [隔離退件目錄]\n' "$0" >&2
    exit 1
  fi

  if [[ ! -d "${staging_dir}" ]]; then
    printf '[ERROR] 暫存目錄不存在：%s\n' "${staging_dir}" >&2
    exit 1
  fi

  python3 - "${staging_dir}" "${target_dir}" "${rejected_dir}" "${QUARANTINE_MAX_BYTES}" "${QUARANTINE_MAX_FILES}" "${DRY_RUN}" <<'PY'
import os
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

staging = Path(sys.argv[1]).resolve()
target = Path(sys.argv[2]).resolve()
rejected = Path(sys.argv[3]).resolve()
max_bytes = int(sys.argv[4])
max_files = int(sys.argv[5])
dry_run = sys.argv[6].lower() == "true"

files = sorted(p for p in staging.rglob("*") if p.is_file())
ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")

if not files:
    print("[QUARANTINE_REJECT] 暫存目錄為空（0 個輸出檔）。", file=sys.stderr)
    sys.exit(1)

if len(files) > max_files:
    reason = f"單次輸出檔案數超過上限：{len(files)} > {max_files}"
    print(f"[QUARANTINE_REJECT] {reason}", file=sys.stderr)
    if not dry_run:
        batch_dir = rejected / f"{ts}_batch_overflow"
        batch_dir.mkdir(parents=True, exist_ok=True)
        for src in files:
            rel = src.relative_to(staging)
            dest = batch_dir / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(src), str(dest))
        (batch_dir / "REJECT_REASON.txt").write_text(reason + "\n", encoding="utf-8")
    sys.exit(1)

passed = []
failed = []

for src in files:
    rel = src.relative_to(staging)
    reasons = []
    size = src.stat().st_size
    if size == 0:
        reasons.append("檔案為空（0 bytes）")
    if size > max_bytes:
        reasons.append(f"檔案大小超限（{size} bytes > {max_bytes} bytes）")
    try:
        raw = src.read_bytes()
        if b"\x00" in raw:
            reasons.append("偵測到二進位 NUL 位元組")
        text = raw.decode("utf-8")
        if size > 0 and not text.strip():
            reasons.append("檔案僅包含空白字元")
    except UnicodeDecodeError as exc:
        reasons.append(f"非合法 UTF-8 編碼：{exc}")

    if reasons:
        failed.append((src, rel, "；".join(reasons)))
    else:
        passed.append((src, rel))

for src, rel, reason in failed:
    print(f"[QUARANTINE_REJECT] {rel}: {reason}", file=sys.stderr)
    if not dry_run:
        safe_name = str(rel).replace(os.sep, "__")
        rejected.mkdir(parents=True, exist_ok=True)
        rej_file = rejected / f"{ts}_{safe_name}"
        shutil.move(str(src), str(rej_file))
        (rejected / f"{ts}_{safe_name}.reason.txt").write_text(
            f"source: {rel}\ntime_utc: {ts}\nreason: {reason}\n",
            encoding="utf-8",
        )

for src, rel in passed:
    if dry_run:
        print(f"[DRY_RUN][QUARANTINE_PASS] {rel} -> {target / rel}")
    else:
        dest = target / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(src), str(dest))
        print(f"[QUARANTINE_PASS] {rel} -> {dest}")

print(f"[QUARANTINE_SUMMARY] 通過={len(passed)} 退件={len(failed)} DRY_RUN={dry_run}")
sys.exit(1 if failed else 0)
PY
}

main "$@"
