#!/usr/bin/env python3
"""靜態題目索引建置器（W5-02）。

產出：
- 00_Meta/題目索引.md

規格：
- 依單元列出所有有效題目與來源筆記。
- 彙總數字讀取 00_Meta/dashboard_data.json（若未提供則依現場掃描靜態計算），
  完全不使用即時 DataviewJS，確保平板與手機快速開啟。
- 每個單元附上對應 Canvas 的 wikilink（必含 .canvas 副檔名）。
- 預設 DRY_RUN=true（須明確傳入 --apply 或 DRY_RUN=false 才寫檔）。
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import re
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from lib.frontmatter import (  # noqa: E402
    normalize_scalar,
    read_markdown_frontmatter,
)

IGNORED_PARTS = {"export", ".git", ".migration_backup", ".trash", "templates"}
SKIP_FILENAMES = {"README.md", "index.md", "首頁.md"}


def sanitize_canvas_filename(unit: str) -> str:
    """將單元名稱轉為安全 .canvas 檔名（與 build_canvas.py 一致）。"""
    cleaned = re.sub(r'[\\/:*?"<>|\s]+', "_", unit.strip()).strip("_.")
    if not cleaned:
        cleaned = "未分類"
    return f"{cleaned}.canvas"


def build_unit_canvas_filenames(units: List[str]) -> Dict[str, str]:
    """為所有單元分配不碰撞的 .canvas 檔名。"""
    mapping: Dict[str, str] = {}
    used: set[str] = set()
    for unit in sorted(set(units)):
        fname = sanitize_canvas_filename(unit)
        if fname in used:
            suffix = hashlib.sha256(unit.encode("utf-8")).hexdigest()[:6]
            fname = f"{fname[:-7]}_{suffix}.canvas"
        used.add(fname)
        mapping[unit] = fname
    return mapping


def _escape_md_cell(value: str) -> str:
    return value.replace("|", "\\|").replace("\r", " ").replace("\n", " ").strip()


def _collect_md(directory: Path) -> List[Path]:
    if not directory.is_dir():
        return []
    return [
        p
        for p in sorted(directory.rglob("*.md"))
        if not any(part in IGNORED_PARTS for part in p.parts) and p.name not in SKIP_FILENAMES
    ]


def _load_dashboard_summary(dashboard_json: Path) -> Dict[str, Any]:
    if not dashboard_json.is_file():
        return {}
    try:
        data = json.loads(dashboard_json.read_text(encoding="utf-8-sig"))
        return data if isinstance(data, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}


def collect_questions_by_unit(questions_dir: Path, repo_root: Path) -> Dict[str, Any]:
    grouped: Dict[str, List[Dict[str, str]]] = defaultdict(list)
    legacy_count = 0
    total_count = 0

    for qfile in _collect_md(questions_dir):
        fm, _body, err = read_markdown_frontmatter(qfile)
        if err or fm is None:
            continue
        if fm.get("legacy") is True:
            legacy_count += 1
            continue
        qid = normalize_scalar(fm.get("ID"))
        if not qid:
            continue
        total_count += 1
        unit = normalize_scalar(fm.get("單元")) or "未分類"
        rel = qfile.relative_to(repo_root).as_posix() if qfile.is_relative_to(repo_root) else qfile.name
        rel_no_ext = rel[:-3] if rel.endswith(".md") else rel
        grouped[unit].append(
            {
                "id": qid,
                "stem_name": qfile.stem,
                "wikilink": f"[[{rel_no_ext}|{qid}]]",
                "difficulty": normalize_scalar(fm.get("難度")) or "未標記",
                "qtype": normalize_scalar(fm.get("題型")) or "未標記",
                "source_note": normalize_scalar(fm.get("來源筆記")) or "（未連結）",
                "created_at": normalize_scalar(fm.get("建立日期")) or "-",
                "expires_at": normalize_scalar(fm.get("時效至")) or "無期限",
                "path": rel,
            }
        )

    for unit in grouped:
        grouped[unit].sort(key=lambda item: (item["id"], item["path"]))

    return {
        "units": dict(sorted(grouped.items())),
        "total_questions": total_count,
        "legacy_skipped": legacy_count,
    }


def render_question_index_md(
    collected: Dict[str, Any],
    dashboard_data: Dict[str, Any],
    generated_at: str,
    canvas_rel_dir: str = "00_Meta/canvas",
) -> str:
    units_map: Dict[str, List[Dict[str, str]]] = collected["units"]
    dash_summary = dashboard_data.get("summary") if isinstance(dashboard_data.get("summary"), dict) else {}
    dash_units_list = dashboard_data.get("units") if isinstance(dashboard_data.get("units"), list) else []
    dash_units = {
        str(item.get("unit")): item
        for item in dash_units_list
        if isinstance(item, dict) and item.get("unit")
    }

    all_units = sorted(set(units_map.keys()) | set(dash_units.keys()))
    canvas_names = build_unit_canvas_filenames(all_units)

    total_questions = dash_summary.get("total_questions", collected["total_questions"])
    total_notes = dash_summary.get("total_notes", 0)
    overall_cov = dash_summary.get("overall_coverage_rate", 0.0)
    cov_pct = f"{float(overall_cov) * 100:.1f}%"

    lines: List[str] = [
        "# 題目靜態總索引",
        "",
        f"> 最後建置（UTC）：`{generated_at}`｜靜態資料來源：`00_Meta/dashboard_data.json`（零即時查詢，平板／手機秒開）",
        "> 導覽：[[00_Meta/儀表板|學習儀表板]]｜[[00_Meta/canvas/Canvas索引|單元 Canvas 地圖總覽]]",
        "",
        "## 靜態總覽",
        "",
        "| 指標 | 數值 |",
        "|---|---:|",
        f"| 有效題目總數 | {total_questions} |",
        f"| 涵蓋單元數 | {len(all_units)} |",
        f"| 結構化筆記總數 | {total_notes} |",
        f"| 整體筆記覆蓋率 | {cov_pct} |",
        f"| 略過 legacy 舊題數 | {collected['legacy_skipped']} |",
        "",
        "## 單元快速目錄",
        "",
        "| 單元 | 有效題數 | 筆記覆蓋率 | 單元知識地圖 |",
        "|---|---:|---:|---|",
    ]

    if all_units:
        for unit in all_units:
            q_list = units_map.get(unit, [])
            u_dash = dash_units.get(unit, {})
            u_cov = f"{float(u_dash.get('coverage_rate', 0.0)) * 100:.1f}%"
            c_fname = canvas_names[unit]
            c_link = f"[[{canvas_rel_dir}/{c_fname}|{unit} 地圖]]"
            lines.append(f"| {_escape_md_cell(unit)} | {len(q_list)} | {u_cov} | {c_link} |")
    else:
        lines.append("| （尚無單元資料） | 0 | 0.0% | - |")

    for unit in all_units:
        q_list = units_map.get(unit, [])
        u_dash = dash_units.get(unit, {})
        u_notes = u_dash.get("note_count", 0)
        u_cov = f"{float(u_dash.get('coverage_rate', 0.0)) * 100:.1f}%"
        c_fname = canvas_names[unit]
        lines.extend(
            [
                "",
                f"## {unit}",
                "",
                f"- 有效題數：{len(q_list)}｜單元筆記數：{u_notes}｜覆蓋率：{u_cov}｜"
                f"地圖：[[{canvas_rel_dir}/{c_fname}|{unit}.canvas]]",
                "",
                "| ID | 題目連結 | 難度 | 題型 | 來源筆記 | 建立日期 | 時效至 |",
                "|---|---|---|---|---|---|---|",
            ]
        )
        if q_list:
            for q in q_list:
                lines.append(
                    f"| `{_escape_md_cell(q['id'])}` | {q['wikilink']} | "
                    f"{_escape_md_cell(q['difficulty'])} | {_escape_md_cell(q['qtype'])} | "
                    f"{_escape_md_cell(q['source_note'])} | {_escape_md_cell(q['created_at'])} | "
                    f"{_escape_md_cell(q['expires_at'])} |"
                )
        else:
            lines.append("| - | （此單元尚無已建檔題目） | - | - | - | - | - |")

    lines.append("")
    return "\n".join(lines)


def main(argv: List[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="產出 00_Meta/題目索引.md 靜態題目總表（W5-02）")
    parser.add_argument("--repo-root", default=".", help="倉庫根目錄")
    parser.add_argument("--questions-dir", default=None, help="題目目錄（預設 03_Mock_Exams）")
    parser.add_argument("--dashboard-json", default=None, help="靜態儀表板 JSON（預設 00_Meta/dashboard_data.json）")
    parser.add_argument("--output", default=None, help="輸出 Markdown 路徑（預設 00_Meta/題目索引.md）")
    parser.add_argument("--timestamp", default=None, help="指定 ISO 8601 時間戳（測試可重現用）")
    parser.add_argument("--dry-run", action="store_true", help="乾跑模式（不寫檔）")
    parser.add_argument("--apply", action="store_true", help="實際寫入檔案（等同 DRY_RUN=false）")
    args = parser.parse_args(argv)

    if args.dry_run:
        dry_run = True
    elif args.apply:
        dry_run = False
    else:
        dry_run = os.getenv("DRY_RUN", "true").lower() != "false"

    repo_root = Path(args.repo_root).resolve()
    questions_dir = Path(args.questions_dir).resolve() if args.questions_dir else repo_root / "03_Mock_Exams"
    dash_json = (
        Path(args.dashboard_json).resolve()
        if args.dashboard_json
        else repo_root / "00_Meta" / "dashboard_data.json"
    )
    out_md = Path(args.output).resolve() if args.output else repo_root / "00_Meta" / "題目索引.md"
    generated_at = args.timestamp or dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    collected = collect_questions_by_unit(questions_dir, repo_root)
    dash_data = _load_dashboard_summary(dash_json)
    md_text = render_question_index_md(collected, dash_data, generated_at)

    if dry_run:
        print(
            f"[DRY_RUN][QUESTION_INDEX] units={len(collected['units'])} "
            f"questions={collected['total_questions']} output={out_md}"
        )
        return 0

    out_md.parent.mkdir(parents=True, exist_ok=True)
    out_md.write_text(md_text, encoding="utf-8", newline="\n")
    print(f"[QUESTION_INDEX] 已輸出 {out_md}（units={len(collected['units'])}, questions={collected['total_questions']}）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
