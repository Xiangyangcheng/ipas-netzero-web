#!/usr/bin/env python3
"""每月離峰法規與知識庫索引維護管線（W5-04）。

功能摘要：
- 嚴格檢查每月離峰排程不與週四至週日主要排程（ThuPrep / SatRelease / SunSync）重疊。
- 內建權杖、執行逾時（480s 斷路器）與配額門檻（90% 節流 / 95% 斷路）防呆閘道。
- 支援 LLM_MOCK=1 離線確定性法規更新摘要，以及純標準函式庫唯讀掃描知識庫各目錄 `.md` 筆記統計。
- 預設 DRY_RUN=true，僅於明確指定 --apply 或 DRY_RUN=false 且提供 output_path 時寫出報告。
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

MONTHLY_SCHEDULE: dict[str, Any] = {
    "state": "MonthlyMaint",
    "allowed_weekdays": [1, 2, 3],
    "weekday": 2,
    "day_of_month": 15,
    "hour": 3,
    "minute": 0,
    "timezone": "Asia/Taipei",
    "cron_utc": "0 19 14 * *",
}

MAIN_WEEKLY_SCHEDULES: list[dict[str, Any]] = [
    {"state": "ThuPrep", "weekday": 4, "hour": 6, "minute": 0, "timezone": "Asia/Taipei"},
    {"state": "SatRelease", "weekday": 6, "hour": 8, "minute": 0, "timezone": "Asia/Taipei"},
    {"state": "SunSync", "weekday": 7, "hour": 22, "minute": 0, "timezone": "Asia/Taipei"},
]

EXCLUDED_SCAN_DIRS: frozenset[str] = frozenset(
    {".git", ".obsidian", ".trash", "node_modules"}
)
BLACKOUT_WEEKDAYS: frozenset[int] = frozenset({4, 5, 6, 7})
TAIPEI_TZ = timezone(timedelta(hours=8))

_MOCK_REGULATION_UPDATES: list[dict[str, Any]] = [
    {
        "id": "TW-MOENV-CLIMATE-FEE",
        "authority": "環境部氣候變遷署",
        "title": "氣候變遷因應法與碳費徵收相關子法追蹤",
        "domain": "淨零碳排",
        "status": "mock_checked",
        "summary": "離線模擬：確認碳費收費辦法、自主減量計畫管理辦法與優惠費率申報期程重點。",
        "mock": True,
    },
    {
        "id": "TW-MOENV-GHG-INVENTORY",
        "authority": "環境部氣候變遷署",
        "title": "溫室氣體排放量盤查登錄及查驗管理辦法",
        "domain": "碳盤查與查驗",
        "status": "mock_checked",
        "summary": "離線模擬：檢核年度排放量盤查登錄門檻、排放係數更新與第三方查驗規範。",
        "mock": True,
    },
    {
        "id": "TW-MOEA-ENERGY-MGMT",
        "authority": "經濟部能源署",
        "title": "能源管理法與能源用戶節約能源規定",
        "domain": "能源管理",
        "status": "mock_checked",
        "summary": "離線模擬：彙整契約容量 800 kW 以上能源大用戶年均節電率與設備能效申報要點。",
        "mock": True,
    },
]


def check_schedule_non_overlap(
    monthly_sched: dict[str, Any] | None = None,
    weekly_schedules: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """檢查每月離峰維護排程是否避開週四至週日黑窗期及各主要週排程視窗。"""
    m_sched = monthly_sched if monthly_sched is not None else MONTHLY_SCHEDULE
    w_list = weekly_schedules if weekly_schedules is not None else MAIN_WEEKLY_SCHEDULES

    m_wd = int(m_sched["weekday"])
    m_hour = int(m_sched.get("hour", 0))
    conflicts: list[str] = []

    if m_wd in BLACKOUT_WEEKDAYS:
        conflicts.append(f"monthly_weekday_{m_wd}_in_thu_sun_blackout")

    for weekly in w_list:
        w_wd = int(weekly["weekday"])
        w_hour = int(weekly.get("hour", -1))
        if m_wd == w_wd and m_hour == w_hour:
            w_state = str(weekly.get("state", "weekly"))
            conflicts.append(
                f"overlap_with_{w_state}_weekday_{m_wd}_hour_{m_hour}"
            )

    return {
        "ok": len(conflicts) == 0,
        "conflicts": conflicts,
        "monthly_weekday": m_wd,
        "weekly_weekdays": sorted({int(w["weekday"]) for w in w_list}),
    }


def evaluate_monthly_guard(
    quota_ratio: float = 0.0,
    github_pat: str | None = None,
    require_pat: bool = True,
    elapsed_seconds: float = 0.0,
    timeout_seconds: float = 480.0,
    quota_warn_ratio: float = 0.90,
    quota_breaker_ratio: float = 0.95,
) -> dict[str, Any]:
    """依序評估權杖、逾時斷路器與配額門檻，任一觸發即轉入 TrippedAlert -> NeedHuman。"""
    if require_pat and not (github_pat or "").strip():
        return {
            "ok": False,
            "state": "TrippedAlert",
            "next_state": "NeedHuman",
            "reason": "missing_github_pat",
            "level": "red",
            "quota_ratio": quota_ratio,
            "elapsed_seconds": elapsed_seconds,
        }
    if elapsed_seconds >= timeout_seconds:
        return {
            "ok": False,
            "state": "TrippedAlert",
            "next_state": "NeedHuman",
            "reason": "timeout_circuit_breaker",
            "level": "red",
            "quota_ratio": quota_ratio,
            "elapsed_seconds": elapsed_seconds,
        }
    if quota_ratio >= quota_breaker_ratio:
        return {
            "ok": False,
            "state": "TrippedAlert",
            "next_state": "NeedHuman",
            "reason": "quota_circuit_breaker_95",
            "level": "red",
            "quota_ratio": quota_ratio,
            "elapsed_seconds": elapsed_seconds,
        }
    if quota_ratio >= quota_warn_ratio:
        return {
            "ok": False,
            "state": "TrippedAlert",
            "next_state": "NeedHuman",
            "reason": "quota_throttled_90",
            "level": "yellow",
            "quota_ratio": quota_ratio,
            "elapsed_seconds": elapsed_seconds,
        }
    return {
        "ok": True,
        "state": "QuotaPreCheck",
        "next_state": "MonthlyMaint",
        "level": "normal",
        "quota_ratio": quota_ratio,
        "elapsed_seconds": elapsed_seconds,
    }


def collect_regulation_updates(
    llm_mock: bool = True,
    sources: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    """彙整台灣淨零、能源與環境法規更新摘要（支援 LLM_MOCK 離線確定性模式）。"""
    env_mock = os.environ.get("LLM_MOCK", "1").strip() == "1"
    if llm_mock or env_mock:
        if sources:
            mock_items: list[dict[str, Any]] = []
            for idx, src in enumerate(sources, start=1):
                src_id = str(src.get("id") or f"TW-MOCK-{idx:02d}")
                title = str(src.get("title") or src.get("name") or "法規動態來源")
                authority = str(src.get("authority") or src.get("source") or "主管機關")
                domain = str(src.get("domain") or "淨零與能源")
                mock_items.append(
                    {
                        "id": src_id,
                        "authority": authority,
                        "title": title,
                        "domain": domain,
                        "status": "mock_checked",
                        "summary": f"離線模擬：{title} 例行法規追蹤完成，無須連線呼叫。",
                        "mock": True,
                    }
                )
            return mock_items
        return [dict(item) for item in _MOCK_REGULATION_UPDATES]

    # 非模擬模式：僅整理傳入來源清單，不主動發起未授權網路存取
    collected: list[dict[str, Any]] = []
    for idx, src in enumerate(sources or [], start=1):
        collected.append(
            {
                "id": str(src.get("id") or f"REG-{idx:02d}"),
                "authority": str(src.get("authority") or src.get("source") or "主管機關"),
                "title": str(src.get("title") or src.get("name") or "未命名法規來源"),
                "domain": str(src.get("domain") or "法規動態"),
                "status": str(src.get("status") or "pending_review"),
                "summary": str(src.get("summary") or "待離峰檢閱來源內容。"),
                "mock": False,
            }
        )
    return collected


def rebuild_vault_index_summary(repo_root: Path) -> dict[str, Any]:
    """純標準函式庫唯讀掃描知識庫頂層主題目錄的 `.md` 筆記數量。"""
    root = Path(repo_root)
    dir_counts: dict[str, int] = {}
    root_md_count = 0
    total_md_count = 0

    if not root.is_dir():
        return {
            "repo_root": str(root),
            "total_markdown_files": 0,
            "root_markdown_files": 0,
            "directories": {},
            "directory_count": 0,
        }

    for entry in sorted(root.iterdir(), key=lambda p: p.name):
        if entry.name in EXCLUDED_SCAN_DIRS:
            continue
        if entry.is_file() and entry.suffix.lower() == ".md":
            root_md_count += 1
            total_md_count += 1
            continue
        if entry.is_dir():
            count = 0
            for md_file in entry.rglob("*.md"):
                if any(part in EXCLUDED_SCAN_DIRS for part in md_file.parts):
                    continue
                if md_file.is_file():
                    count += 1
            dir_counts[entry.name] = count
            total_md_count += count

    return {
        "repo_root": str(root),
        "total_markdown_files": total_md_count,
        "root_markdown_files": root_md_count,
        "directories": dict(sorted(dir_counts.items())),
        "directory_count": len(dir_counts),
    }


def _render_monthly_markdown(
    month: str,
    reg_updates: list[dict[str, Any]],
    vault_index: dict[str, Any],
    schedule_check: dict[str, Any],
) -> str:
    """渲染每月離峰法規與索引整理報告（UTF-8 LF Markdown）。"""
    lines: list[str] = [
        f"# 每月離峰法規與索引整理報告（{month}）",
        "",
        f"- 維護排程狀態：`{MONTHLY_SCHEDULE['state']}`（週{MONTHLY_SCHEDULE['weekday']} "
        f"{MONTHLY_SCHEDULE['hour']:02d}:{MONTHLY_SCHEDULE['minute']:02d} {MONTHLY_SCHEDULE['timezone']}）",
        f"- 排程防撞檢核：{'通過' if schedule_check['ok'] else '衝突'}",
        f"- 法規追蹤筆數：{len(reg_updates)}",
        f"- 知識庫 Markdown 總數：{vault_index['total_markdown_files']}（頂層目錄 {vault_index['directory_count']} 個）",
        "",
        "## 一、法規更新摘要",
        "| 代號 | 主管機關 | 主題 | 狀態 | 摘要 |",
        "| --- | --- | --- | --- | --- |",
    ]

    if reg_updates:
        for item in reg_updates:
            rid = str(item.get("id", "-")).replace("|", "\\|")
            auth = str(item.get("authority", "-")).replace("|", "\\|")
            title = str(item.get("title", "-")).replace("|", "\\|")
            status = str(item.get("status", "-")).replace("|", "\\|")
            summary = str(item.get("summary", "-")).replace("|", "\\|").replace("\n", " ")
            lines.append(f"| {rid} | {auth} | {title} | {status} | {summary} |")
    else:
        lines.append("| - | - | 本月無新增法規追蹤項目 | - | - |")

    lines.extend(
        [
            "",
            "## 二、知識庫目錄索引統計",
            "| 頂層目錄 | Markdown 筆記數 |",
            "| --- | ---: |",
        ]
    )

    directories: dict[str, int] = vault_index.get("directories", {})
    if directories:
        for dir_name, count in sorted(directories.items()):
            safe_dir = str(dir_name).replace("|", "\\|")
            lines.append(f"| {safe_dir} | {count} |")
    else:
        lines.append("| （無頂層目錄） | 0 |")

    return "\n".join(lines).replace("\r\n", "\n").replace("\r", "\n") + "\n"


def run_monthly_reg_sync(
    repo_root: Path,
    output_path: Path | None = None,
    month: str = "2026-12",
    quota_ratio: float = 0.0,
    github_pat: str | None = None,
    require_pat: bool = True,
    elapsed_seconds: float = 0.0,
    timeout_seconds: float = 480.0,
    llm_mock: bool = True,
    dry_run: bool = True,
) -> dict[str, Any]:
    """執行每月離峰法規與知識庫索引維護主流程。"""
    guard = evaluate_monthly_guard(
        quota_ratio=quota_ratio,
        github_pat=github_pat,
        require_pat=require_pat,
        elapsed_seconds=elapsed_seconds,
        timeout_seconds=timeout_seconds,
    )
    schedule_check = check_schedule_non_overlap()

    if not guard["ok"]:
        return {
            "ok": False,
            "state": "TrippedAlert",
            "next_state": "NeedHuman",
            "reason": guard["reason"],
            "guard": guard,
            "schedule_check": schedule_check,
            "wrote": False,
            "dry_run": dry_run,
        }

    if not schedule_check["ok"]:
        return {
            "ok": False,
            "state": "TrippedAlert",
            "next_state": "NeedHuman",
            "reason": "schedule_overlap_conflict",
            "guard": guard,
            "schedule_check": schedule_check,
            "wrote": False,
            "dry_run": dry_run,
        }

    reg_updates = collect_regulation_updates(llm_mock=llm_mock)
    vault_index = rebuild_vault_index_summary(Path(repo_root))
    rendered = _render_monthly_markdown(
        month=month,
        reg_updates=reg_updates,
        vault_index=vault_index,
        schedule_check=schedule_check,
    )

    wrote = False
    resolved_out: str | None = str(output_path) if output_path is not None else None
    if not dry_run and output_path is not None:
        out_file = Path(output_path)
        out_file.parent.mkdir(parents=True, exist_ok=True)
        with out_file.open("w", encoding="utf-8", newline="\n") as fh:
            fh.write(rendered)
        wrote = True

    return {
        "ok": True,
        "state": "MonthlyMaint",
        "next_state": "Idle",
        "month": month,
        "dry_run": dry_run,
        "wrote": wrote,
        "output_path": resolved_out,
        "guard": guard,
        "schedule_check": schedule_check,
        "regulation_updates_count": len(reg_updates),
        "regulation_updates": reg_updates,
        "vault_index": vault_index,
        "markdown": rendered,
    }


def _resolve_dry_run(flag_dry_run: bool, flag_apply: bool) -> bool:
    """依 CLI 參數與環境變數 DRY_RUN（預設 true）決定是否為預覽模式。"""
    if flag_dry_run:
        return True
    if flag_apply:
        return False
    env_val = os.environ.get("DRY_RUN", "true").strip().lower()
    return env_val not in {"0", "false", "no"}


def main(argv: list[str] | None = None) -> int:
    """CLI 進入點：解析參數、執行每月離峰法規與索引整理並輸出 JSON 摘要。"""
    default_month = datetime.now(TAIPEI_TZ).strftime("%Y-%m")
    parser = argparse.ArgumentParser(description="每月離峰法規與知識庫索引維護管線（W5-04）")
    parser.add_argument("--repo-root", type=Path, default=Path("."))
    parser.add_argument("--output", dest="output_path", type=Path, default=None)
    parser.add_argument("--month", type=str, default=default_month)
    parser.add_argument("--quota-ratio", type=float, default=0.0)
    parser.add_argument("--elapsed-seconds", type=float, default=0.0)
    parser.add_argument("--dry-run", action="store_true", default=False)
    parser.add_argument("--apply", action="store_true", default=False)

    args = parser.parse_args(argv)
    dry_run = _resolve_dry_run(args.dry_run, args.apply)
    llm_mock = os.environ.get("LLM_MOCK", "1").strip() == "1"
    github_pat = os.environ.get("GITHUB_PAT")

    result = run_monthly_reg_sync(
        repo_root=args.repo_root,
        output_path=args.output_path,
        month=args.month,
        quota_ratio=args.quota_ratio,
        github_pat=github_pat,
        require_pat=True,
        elapsed_seconds=args.elapsed_seconds,
        llm_mock=llm_mock,
        dry_run=dry_run,
    )
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
