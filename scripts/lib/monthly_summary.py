#!/usr/bin/env python3
"""月度維護摘要產生器（W2-07）。

彙整指定月份之 00_Meta/runlog/*.tsv 成月摘要，並列出需人工檢視之
Python 相依套件與 GitHub Actions 固定版本清單。
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import math
import os
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Dict, List, Tuple

USES_RE = re.compile(r"^\s*-?\s*uses:\s*([^\s#]+)")


def previous_month_utc(now: dt.datetime | None = None) -> str:
    cur = now or dt.datetime.now(dt.timezone.utc)
    first_of_this_month = cur.replace(day=1)
    last_of_prev = first_of_this_month - dt.timedelta(days=1)
    return last_of_prev.strftime("%Y-%m")


def aggregate_runlogs(runlog_dir: Path, month: str) -> Dict[str, object]:
    total_jobs = 0
    ok_jobs = 0
    billable_minutes = 0
    total_calls = 0
    by_role: Counter[str] = Counter()
    by_provider: Counter[str] = Counter()
    by_result: Counter[str] = Counter()

    if runlog_dir.is_dir():
        for tsv in sorted(runlog_dir.glob("*.tsv")):
            try:
                with tsv.open("r", encoding="utf-8-sig") as fp:
                    reader = csv.reader(fp, delimiter="\t")
                    for row in reader:
                        if not row or len(row) < 6:
                            continue
                        ts_raw = row[0].strip()
                        if ts_raw.lower() in {"timestamp", "time", "時間", "ts_utc"}:
                            continue
                        if not ts_raw.startswith(month):
                            continue
                        role = row[1].strip() or "unknown"
                        provider = row[2].strip() or "unknown"
                        try:
                            calls = int(row[3].strip())
                        except ValueError:
                            calls = 0
                        try:
                            dur = float(row[4].strip())
                        except ValueError:
                            dur = 1.0
                        result = row[5].strip() or "unknown"

                        total_jobs += 1
                        if result == "ok":
                            ok_jobs += 1
                        billable_minutes += max(1, math.ceil(dur / 60.0))
                        total_calls += calls
                        by_role[role] += 1
                        by_provider[provider] += calls
                        by_result[result] += 1
            except OSError:
                continue

    success_rate = round((ok_jobs / total_jobs) * 100.0, 2) if total_jobs > 0 else 100.0
    return {
        "month": month,
        "total_jobs": total_jobs,
        "ok_jobs": ok_jobs,
        "success_rate": success_rate,
        "billable_minutes": billable_minutes,
        "total_calls": total_calls,
        "by_role": dict(sorted(by_role.items())),
        "by_provider": dict(sorted(by_provider.items())),
        "by_result": dict(sorted(by_result.items())),
    }


def collect_pinned_dependencies(repo_root: Path) -> Tuple[List[str], List[str]]:
    py_deps: List[str] = []
    req_file = repo_root / "scripts" / "requirements.txt"
    if req_file.is_file():
        for ln in req_file.read_text(encoding="utf-8-sig").splitlines():
            clean = ln.strip()
            if clean and not clean.startswith("#"):
                py_deps.append(clean)

    actions_set: set[str] = set()
    wf_dir = repo_root / ".github" / "workflows"
    if wf_dir.is_dir():
        for wf in sorted(list(wf_dir.glob("*.yml")) + list(wf_dir.glob("*.yaml"))):
            for ln in wf.read_text(encoding="utf-8-sig").splitlines():
                m = USES_RE.match(ln)
                if m:
                    actions_set.add(m.group(1).strip())

    return py_deps, sorted(actions_set)


def render_monthly_markdown(
    stats: Dict[str, object],
    py_deps: List[str],
    actions_used: List[str],
) -> str:
    now_utc = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    lines: List[str] = [
        f"# 月度維護摘要（{stats['month']}）",
        "",
        f"> 產生時間（UTC）：`{now_utc}`",
        "",
        "## 1. Actions 與模型用量彙整",
        "",
        "| 指標 | 數值 |",
        "|---|---:|",
        f"| 執行 Job 總數 | {stats['total_jobs']} |",
        f"| 成功次數 | {stats['ok_jobs']} |",
        f"| 成功率 | {stats['success_rate']}% |",
        f"| 累計計費分鐘（逐 job 進位） | {stats['billable_minutes']} / 2000 |",
        f"| 模型總呼叫次數 | {stats['total_calls']} |",
        "",
        "### 各角色執行次數",
        "",
    ]
    by_role = stats["by_role"]
    if isinstance(by_role, dict) and by_role:
        for role, cnt in by_role.items():
            lines.append(f"- `{role}`：{cnt} 次")
    else:
        lines.append("- 本月尚無 runlog 紀錄。")

    lines.extend(["", "### 各供應商呼叫次數", ""])
    by_prov = stats["by_provider"]
    if isinstance(by_prov, dict) and by_prov:
        for prov, cnt in by_prov.items():
            lines.append(f"- `{prov}`：{cnt} 次")
    else:
        lines.append("- 無紀錄。")

    lines.extend(["", "## 2. 需人工檢視之依賴與 Action 版本", "", "### Python 相依套件（`scripts/requirements.txt`）", ""])
    if py_deps:
        for dep in py_deps:
            lines.append(f"- [ ] `{dep}`（確認是否有安全性更新）")
    else:
        lines.append("- 無固定相依套件。")

    lines.extend(["", "### GitHub Actions 版本（`.github/workflows/`）", ""])
    if actions_used:
        for act in actions_used:
            lines.append(f"- [ ] `{act}`（確認是否有新版釋出）")
    else:
        lines.append("- 無引用 Actions。")

    lines.extend(
        [
            "",
            "## 3. 每月例行檢核提醒",
            "",
            "- [ ] 核對 Gemini／GitHub／Oracle 免費方案額度政策有無異動。",
            "- [ ] 確認本機與雲端備份可用性與 PAT 到期提醒。",
            "",
        ]
    )
    return "\n".join(lines)


def main(argv: List[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="產出月度維護摘要報告")
    parser.add_argument("--repo-root", default=".", help="倉庫根目錄")
    parser.add_argument("--runlog-dir", default=None, help="runlog 目錄（預設 00_Meta/runlog）")
    parser.add_argument("--month", default=None, help="統計月份 YYYY-MM（預設上個月 UTC）")
    parser.add_argument("--output", default=None, help="輸出 Markdown 路徑")
    parser.add_argument("--dry-run", action="store_true", help="乾跑模式（不寫檔）")
    args = parser.parse_args(argv)

    dry_run = args.dry_run or os.getenv("DRY_RUN", "false").lower() == "true"
    repo_root = Path(args.repo_root).resolve()
    runlog_dir = Path(args.runlog_dir).resolve() if args.runlog_dir else repo_root / "00_Meta" / "runlog"
    month = args.month or previous_month_utc()
    out_path = (
        Path(args.output).resolve()
        if args.output
        else runlog_dir / f"monthly_summary_{month}.md"
    )

    stats = aggregate_runlogs(runlog_dir, month)
    py_deps, actions_used = collect_pinned_dependencies(repo_root)
    md = render_monthly_markdown(stats, py_deps, actions_used)

    if dry_run:
        print(
            f"[DRY_RUN][MONTHLY_SUMMARY] month={month} jobs={stats['total_jobs']} "
            f"minutes={stats['billable_minutes']} deps={len(py_deps)} actions={len(actions_used)}"
        )
        return 0

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(md, encoding="utf-8", newline="\n")
    print(f"[MONTHLY_SUMMARY] 已產出 {out_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
