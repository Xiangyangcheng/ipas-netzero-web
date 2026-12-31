#!/usr/bin/env python3
"""GitHub Actions 當月分鐘預算帳本（W1-11）。

加總當月 00_Meta/runlog/*.tsv 各 job 耗時（逐 job 無條件進位至整分鐘）：
- >= 1,400 分鐘（70%）：輸出警告
- >= 1,800 分鐘（90%）：略過非關鍵角色（回傳碼 10），補跑／關鍵角色優先
- >= 1,900 分鐘（95%）：寫入 .hermes/DISABLED 停機（回傳碼 20）
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Tuple

WARN_MINUTES = 1400
SKIP_MINUTES = 1800
STOP_MINUTES = 1900


def parse_month_and_minutes(runlog_dir: Path, target_month: str) -> Tuple[int, int]:
    """統計指定月份（YYYY-MM）之進位後總分鐘數與 job 數。"""
    total_minutes = 0
    job_count = 0
    if not runlog_dir.is_dir():
        return 0, 0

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
                    if not ts_raw.startswith(target_month):
                        continue
                    try:
                        dur_sec = float(row[4].strip())
                    except ValueError:
                        continue
                    billable = max(1, math.ceil(dur_sec / 60.0))
                    total_minutes += billable
                    job_count += 1
        except OSError:
            continue
    return total_minutes, job_count


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="計算當月 Actions 分鐘預算")
    parser.add_argument("--runlog-dir", default="00_Meta/runlog", help="runlog 目錄")
    parser.add_argument(
        "--month",
        default=datetime.now(timezone.utc).strftime("%Y-%m"),
        help="統計月份（YYYY-MM，預設當月 UTC）",
    )
    parser.add_argument("--role", default="unknown", help="目前執行角色")
    parser.add_argument("--critical", default="false", help="是否為關鍵／補跑角色（true/false）")
    parser.add_argument("--disabled-flag", default=".hermes/DISABLED", help="停機旗標檔案路徑")
    parser.add_argument("--dry-run", default="true", help="是否乾跑（true/false）")
    parser.add_argument("--json", action="store_true", dest="as_json", help="以 JSON 輸出")
    args = parser.parse_args(argv)

    runlog_dir = Path(args.runlog_dir)
    is_critical = str(args.critical).lower() == "true"
    dry_run = str(args.dry_run).lower() == "true"
    disabled_flag = Path(args.disabled_flag)

    total_minutes, job_count = parse_month_and_minutes(runlog_dir, args.month)

    status = "ok"
    exit_code = 0
    message = f"當月（{args.month}）已用 {total_minutes}/2000 分鐘（{job_count} 次 job）。"

    if total_minutes >= STOP_MINUTES:
        status = "stop"
        exit_code = 20
        message = (
            f"當月（{args.month}）已達 {total_minutes} 分鐘（>= {STOP_MINUTES}，95% 停機線），"
            f"啟動自動停機。"
        )
        if not dry_run:
            disabled_flag.parent.mkdir(parents=True, exist_ok=True)
            now_utc = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            disabled_flag.write_text(
                f"disabled_at_utc={now_utc}\nreason=minutes_budget_exceeded\n"
                f"month={args.month}\nused_minutes={total_minutes}\n",
                encoding="utf-8",
            )
    elif total_minutes >= SKIP_MINUTES:
        if is_critical:
            status = "warn_critical_allowed"
            exit_code = 0
            message = (
                f"當月（{args.month}）已達 {total_minutes} 分鐘（>= {SKIP_MINUTES}，90% 線），"
                f"保留關鍵／補跑角色 {args.role} 繼續執行。"
            )
        else:
            status = "skip_non_critical"
            exit_code = 10
            message = (
                f"當月（{args.month}）已達 {total_minutes} 分鐘（>= {SKIP_MINUTES}，90% 線），"
                f"略過非關鍵角色 {args.role}。"
            )
    elif total_minutes >= WARN_MINUTES:
        status = "warn"
        exit_code = 0
        message = (
            f"警告：當月（{args.month}）已達 {total_minutes} 分鐘（>= {WARN_MINUTES}，70% 警告線）。"
        )

    payload = {
        "month": args.month,
        "used_minutes": total_minutes,
        "job_count": job_count,
        "role": args.role,
        "critical": is_critical,
        "status": status,
        "dry_run": dry_run,
        "message": message,
    }

    if args.as_json:
        print(json.dumps(payload, ensure_ascii=False))
    else:
        print(f"[MINUTES_LEDGER][{status.upper()}] {message}")

    return exit_code


if __name__ == "__main__":
    sys.exit(main())
