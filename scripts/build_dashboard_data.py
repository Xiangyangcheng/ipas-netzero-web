#!/usr/bin/env python3
"""靜態儀表板資料與五圖 Markdown 頁面建置器（W2-05 ＋ W5-03）。

產出：
- 00_Meta/dashboard_data.json
- 00_Meta/儀表板.md

統計與視覺化（五張圖，皆讀取 dashboard_data.json，零即時查詢）：
1. 各單元題數
2. 各單元覆蓋率（有題目的筆記占比）
3. 難度分布
4. 弱項單元分析（錯題率／80 分診斷）
5. 每週新增題目趨勢

呈現策略：靜態數據表 ＋ 原生 Mermaid 圖表（手機／平板免外掛直接看）＋ 選配 Obsidian Charts 區塊。
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Dict, List, Set

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from lib.frontmatter import (  # noqa: E402
    extract_wikilink_target,
    is_valid_date_str,
    normalize_scalar,
    read_markdown_frontmatter,
)

IGNORED_PARTS = {"export", ".git", ".migration_backup", ".trash", "templates"}
SKIP_FILENAMES = {"README.md", "index.md", "首頁.md"}


def _collect_md(directory: Path) -> List[Path]:
    if not directory.is_dir():
        return []
    return [
        p
        for p in sorted(directory.rglob("*.md"))
        if not any(part in IGNORED_PARTS for part in p.parts) and p.name not in SKIP_FILENAMES
    ]


def _load_weak_topics(path: Path) -> List[Dict[str, Any]]:
    if not path.is_file():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError):
        return []
    if isinstance(data, list):
        return [item for item in data if isinstance(item, dict)]
    if isinstance(data, dict):
        items = data.get("weak_topics") or data.get("topics")
        if isinstance(items, list):
            return [item for item in items if isinstance(item, dict)]
        combined: List[Dict[str, Any]] = []
        for key in ("excel_units", "obsidian_units", "units"):
            sub = data.get(key)
            if isinstance(sub, list):
                combined.extend(item for item in sub if isinstance(item, dict))
        return combined
    return []


def _mermaid_label(raw: str, max_len: int = 14) -> str:
    clean = str(raw or "未分類").replace('"', "").replace("'", "").replace("\n", " ").strip()
    if len(clean) > max_len:
        clean = clean[: max_len - 1] + "…"
    return f'"{clean}"'


def _extract_wrong_rate_pct(wt: Dict[str, Any]) -> float:
    raw = wt.get("wrong_rate")
    if raw is None:
        raw = wt.get("錯題率")
    if isinstance(raw, (int, float)):
        val = float(raw)
        return round(val * 100.0 if val <= 1.0 else val, 1)
    if isinstance(raw, str):
        s = raw.strip()
        if s.endswith("%"):
            try:
                return round(float(s[:-1]), 1)
            except ValueError:
                pass
        else:
            try:
                val = float(s)
                return round(val * 100.0 if val <= 1.0 else val, 1)
            except ValueError:
                pass
    mastery = wt.get("mastery_score_100")
    if isinstance(mastery, (int, float)):
        return round(max(0.0, min(100.0, 100.0 - float(mastery))), 1)
    return 0.0


def _charts_plugin_block(chart_type: str, labels: List[str], series_title: str, values: List[float | int]) -> List[str]:
    quoted_labels = ", ".join(labels)
    series_vals = ", ".join(str(v) for v in values)
    return [
        "<details>",
        "<summary>選配：Obsidian Charts 外掛靜態區塊（未安裝外掛可略過）</summary>",
        "",
        "```chart",
        f"type: {chart_type}",
        f"labels: [{quoted_labels}]",
        "series:",
        f'  - title: "{series_title}"',
        f"    data: [{series_vals}]",
        "```",
        "",
        "</details>",
    ]


def build_dashboard(
    notes_dir: Path,
    questions_dir: Path,
    weak_topics_path: Path,
    repo_root: Path,
    generated_at: str | None = None,
) -> Dict[str, Any]:
    notes: List[Dict[str, str]] = []
    unit_notes: Dict[str, List[Dict[str, str]]] = defaultdict(list)

    for nfile in _collect_md(notes_dir):
        fm, _body, err = read_markdown_frontmatter(nfile)
        if err or fm is None:
            fm = {}
        title = normalize_scalar(fm.get("title")) or nfile.stem
        unit = normalize_scalar(fm.get("單元")) or normalize_scalar(fm.get("topic")) or nfile.parent.name or "未分類"
        rel = nfile.relative_to(repo_root).as_posix() if nfile.is_relative_to(repo_root) else nfile.name
        info = {"stem": nfile.stem, "title": title, "unit": unit, "path": rel}
        notes.append(info)
        unit_notes[unit].append(info)

    unit_question_counts: Counter[str] = Counter()
    difficulty_counts: Counter[str] = Counter()
    weekly_counts: Counter[str] = Counter()
    referenced_note_keys: Set[str] = set()
    total_questions = 0

    for qfile in _collect_md(questions_dir):
        fm, _body, err = read_markdown_frontmatter(qfile)
        if err or fm is None or fm.get("legacy") is True:
            continue
        qid = normalize_scalar(fm.get("ID"))
        if not qid:
            continue
        total_questions += 1
        unit = normalize_scalar(fm.get("單元")) or "未分類"
        diff = normalize_scalar(fm.get("難度")) or "未標記"
        unit_question_counts[unit] += 1
        difficulty_counts[diff] += 1

        src = normalize_scalar(fm.get("來源筆記"))
        target = extract_wikilink_target(src) if src else None
        if target:
            clean = target.removesuffix(".md").lstrip("/")
            referenced_note_keys.add(clean)
            if "/" in clean:
                referenced_note_keys.add(clean.rsplit("/", 1)[-1])

        created = normalize_scalar(fm.get("建立日期"))
        if created and is_valid_date_str(created):
            iso_year, iso_week, _ = dt.date.fromisoformat(created).isocalendar()
            weekly_counts[f"{iso_year}-W{iso_week:02d}"] += 1

    all_units = sorted(set(unit_notes.keys()) | set(unit_question_counts.keys()))
    units_summary: List[Dict[str, Any]] = []
    notes_without_questions: List[Dict[str, str]] = []
    covered_total = 0

    for unit in all_units:
        u_notes = unit_notes.get(unit, [])
        u_covered = 0
        for n in u_notes:
            rel_no_ext = n["path"].removesuffix(".md")
            is_covered = (
                n["stem"] in referenced_note_keys
                or n["title"] in referenced_note_keys
                or rel_no_ext in referenced_note_keys
            )
            if is_covered:
                u_covered += 1
                covered_total += 1
            else:
                notes_without_questions.append(
                    {"unit": unit, "title": n["title"], "wikilink": f"[[{n['stem']}]]", "path": n["path"]}
                )
        n_cnt = len(u_notes)
        cov_rate = round(u_covered / n_cnt, 4) if n_cnt > 0 else 0.0
        units_summary.append(
            {
                "unit": unit,
                "question_count": unit_question_counts.get(unit, 0),
                "note_count": n_cnt,
                "covered_note_count": u_covered,
                "coverage_rate": cov_rate,
            }
        )

    total_notes = len(notes)
    overall_coverage = round(covered_total / total_notes, 4) if total_notes > 0 else 0.0
    weak_topics = _load_weak_topics(weak_topics_path)

    return {
        "schema_version": "1",
        "generated_at": generated_at or dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "summary": {
            "total_notes": total_notes,
            "total_questions": total_questions,
            "covered_notes": covered_total,
            "overall_coverage_rate": overall_coverage,
            "notes_without_questions_count": len(notes_without_questions),
        },
        "units": units_summary,
        "difficulty_distribution": dict(sorted(difficulty_counts.items())),
        "notes_without_questions": notes_without_questions,
        "weak_topics": weak_topics,
        "weekly_trend": [{"week": w, "count": weekly_counts[w]} for w in sorted(weekly_counts.keys())],
    }


def render_dashboard_md(data: Dict[str, Any]) -> str:
    s = data["summary"]
    cov_pct = f"{s['overall_coverage_rate'] * 100:.1f}%"
    units = data.get("units") or []
    diff_dist = data.get("difficulty_distribution") or {}
    weak_topics = data.get("weak_topics") or []
    weekly_trend = data.get("weekly_trend") or []

    lines: List[str] = [
        "# 知識庫學習儀表板",
        "",
        f"> 最後建置（UTC）：`{data['generated_at']}`｜資料來源：`00_Meta/dashboard_data.json`（純靜態輸出，手機／平板免外掛直讀）",
        "> 快速導覽：[[00_Meta/題目索引|題目靜態總索引]]｜[[00_Meta/canvas/Canvas索引|單元 Canvas 地圖]]",
        "",
        "## 總覽指標",
        "",
        "| 指標 | 數值 |",
        "|---|---:|",
        f"| 結構化筆記數 | {s['total_notes']} |",
        f"| 有效題目數 | {s['total_questions']} |",
        f"| 已有題目筆記數 | {s['covered_notes']} |",
        f"| 整體覆蓋率 | {cov_pct} |",
        f"| 待出題筆記數 | {s['notes_without_questions_count']} |",
        "",
        "## 圖 1：各單元題數分布",
        "",
        "| 單元 | 題數 | 筆記數 | 已覆蓋筆記 | 覆蓋率 |",
        "|---|---:|---:|---:|---:|",
    ]
    if units:
        for u in units:
            lines.append(
                f"| {u['unit']} | {u['question_count']} | {u['note_count']} | "
                f"{u['covered_note_count']} | {u['coverage_rate'] * 100:.1f}% |"
            )
    else:
        lines.append("| （尚無資料） | 0 | 0 | 0 | 0.0% |")

    u_labels = [_mermaid_label(u["unit"]) for u in units] or ['"尚無資料"']
    u_qcounts = [int(u["question_count"]) for u in units] or [0]
    q_ymax = max(max(u_qcounts) + 2, 5)
    lines.extend(
        [
            "",
            "```mermaid",
            "xychart-beta",
            '    title "各單元題數"',
            f"    x-axis [{', '.join(u_labels)}]",
            f'    y-axis "題數" 0 --> {q_ymax}',
            f"    bar [{', '.join(str(v) for v in u_qcounts)}]",
            "```",
            "",
        ]
    )
    lines.extend(_charts_plugin_block("bar", u_labels, "各單元題數", u_qcounts))

    # 圖 2：各單元覆蓋率（%）
    u_covs = [round(float(u["coverage_rate"]) * 100.0, 1) for u in units] or [0.0]
    lines.extend(
        [
            "",
            "## 圖 2：各單元筆記覆蓋率（%）",
            "",
            "> 驗收目標（C-04）：每單元至少 80% 筆記具備對應題目。",
            "",
            "```mermaid",
            "xychart-beta",
            '    title "各單元覆蓋率(%)"',
            f"    x-axis [{', '.join(u_labels)}]",
            '    y-axis "覆蓋率(%)" 0 --> 100',
            f"    bar [{', '.join(str(v) for v in u_covs)}]",
            "```",
            "",
        ]
    )
    lines.extend(_charts_plugin_block("bar", u_labels, "覆蓋率(%)", u_covs))

    # 圖 3：難度分布
    lines.extend(["", "## 圖 3：難度分布", "", "| 難度 | 題數 |", "|---|---:|"])
    if diff_dist:
        for diff, cnt in diff_dist.items():
            lines.append(f"| {diff} | {cnt} |")
    else:
        lines.append("| （尚無資料） | 0 |")

    d_labels = [_mermaid_label(k) for k in diff_dist.keys()] or ['"尚無資料"']
    d_values = [int(v) for v in diff_dist.values()] or [1]
    lines.extend(["", "```mermaid", "pie showData", '    title "題庫難度分布"'])
    if diff_dist:
        for diff, cnt in diff_dist.items():
            lines.append(f"    {_mermaid_label(diff)} : {int(cnt)}")
    else:
        lines.append('    "尚無資料" : 1')
    lines.extend(["```", ""])
    lines.extend(_charts_plugin_block("pie", d_labels, "難度分布", d_values))

    # 圖 4：弱項單元分析（來自 GAS 回寫）
    lines.extend(["", "## 圖 4：弱項單元分析（來自 GAS 回寫）", ""])
    if weak_topics:
        lines.extend(["| 單元 | 錯題率(%) | 掌握分數(百分制) | 80 分診斷 |", "|---|---:|---:|---|"])
        wt_labels: List[str] = []
        wt_rates: List[float] = []
        for wt in weak_topics:
            unit_name = str(wt.get("unit") or wt.get("單元") or "未知")
            wr_pct = _extract_wrong_rate_pct(wt)
            mastery = wt.get("mastery_score_100")
            mastery_txt = f"{float(mastery):.1f}" if isinstance(mastery, (int, float)) else f"{max(0.0, 100.0 - wr_pct):.1f}"
            is_weak = wt.get("is_below_80")
            if not isinstance(is_weak, bool):
                is_weak = float(mastery_txt) < 80.0
            diag = "弱項（<80）" if is_weak else "達標（>=80）"
            lines.append(f"| {unit_name} | {wr_pct:.1f}% | {mastery_txt} | {diag} |")
            wt_labels.append(_mermaid_label(unit_name))
            wt_rates.append(wr_pct)
    else:
        lines.append("- 尚無 `00_Meta/weak_topics.json` 回寫資料（將於 GAS 批改回寫後自動更新）。")
        wt_labels = ['"尚無弱項資料"']
        wt_rates = [0.0]

    lines.extend(
        [
            "",
            "```mermaid",
            "xychart-beta",
            '    title "弱項單元錯題率(%)"',
            f"    x-axis [{', '.join(wt_labels)}]",
            '    y-axis "錯題率(%)" 0 --> 100',
            f"    bar [{', '.join(str(v) for v in wt_rates)}]",
            "```",
            "",
        ]
    )
    lines.extend(_charts_plugin_block("bar", wt_labels, "弱項錯題率(%)", wt_rates))

    # 無題筆記清單
    lines.extend(["", "## 無題筆記清單（優先出題對象）", ""])
    if data["notes_without_questions"]:
        for item in data["notes_without_questions"]:
            lines.append(f"- [{item['unit']}] {item['wikilink']}（`{item['path']}`）")
    else:
        lines.append("- 目前無待出題筆記。")

    # 圖 5：每週新增題目趨勢
    lines.extend(["", "## 圖 5：每週新增題目趨勢", "", "| 週次 | 新增題數 |", "|---|---:|"])
    if weekly_trend:
        for row in weekly_trend:
            lines.append(f"| {row['week']} | {row['count']} |")
    else:
        lines.append("| （尚無資料） | 0 |")

    w_labels = [_mermaid_label(r["week"]) for r in weekly_trend] or ['"尚無資料"']
    w_counts = [int(r["count"]) for r in weekly_trend] or [0]
    w_ymax = max(max(w_counts) + 2, 5)
    lines.extend(
        [
            "",
            "```mermaid",
            "xychart-beta",
            '    title "每週新增題目趨勢"',
            f"    x-axis [{', '.join(w_labels)}]",
            f'    y-axis "新增題數" 0 --> {w_ymax}',
            f"    bar [{', '.join(str(v) for v in w_counts)}]",
            f"    line [{', '.join(str(v) for v in w_counts)}]",
            "```",
            "",
        ]
    )
    lines.extend(_charts_plugin_block("line", w_labels, "每週新增題數", w_counts))

    lines.append("")
    return "\n".join(lines)


def main(argv: List[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="產出靜態儀表板 JSON 與五圖 Markdown（W2-05 / W5-03）")
    parser.add_argument("--repo-root", default=".", help="倉庫根目錄")
    parser.add_argument("--notes-dir", default=None, help="筆記目錄（預設 02_Structured_Notes）")
    parser.add_argument("--questions-dir", default=None, help="題目目錄（預設 03_Mock_Exams）")
    parser.add_argument("--weak-topics", default=None, help="弱項 JSON 路徑（預設 00_Meta/weak_topics.json）")
    parser.add_argument("--output-json", default=None, help="輸出 JSON 路徑（預設 00_Meta/dashboard_data.json）")
    parser.add_argument("--output-md", default=None, help="輸出 Markdown 路徑（預設 00_Meta/儀表板.md）")
    parser.add_argument("--timestamp", default=None, help="指定 ISO 8601 時間戳（測試可重現用）")
    parser.add_argument("--dry-run", action="store_true", help="乾跑模式（不寫檔）")
    args = parser.parse_args(argv)

    dry_run = args.dry_run or os.getenv("DRY_RUN", "false").lower() == "true"
    repo_root = Path(args.repo_root).resolve()
    notes_dir = Path(args.notes_dir).resolve() if args.notes_dir else repo_root / "02_Structured_Notes"
    questions_dir = Path(args.questions_dir).resolve() if args.questions_dir else repo_root / "03_Mock_Exams"
    weak_path = Path(args.weak_topics).resolve() if args.weak_topics else repo_root / "00_Meta" / "weak_topics.json"
    out_json = Path(args.output_json).resolve() if args.output_json else repo_root / "00_Meta" / "dashboard_data.json"
    out_md = Path(args.output_md).resolve() if args.output_md else repo_root / "00_Meta" / "儀表板.md"

    data = build_dashboard(notes_dir, questions_dir, weak_path, repo_root, generated_at=args.timestamp)
    md_text = render_dashboard_md(data)

    if dry_run:
        print(
            f"[DRY_RUN][DASHBOARD] notes={data['summary']['total_notes']} "
            f"questions={data['summary']['total_questions']} "
            f"coverage={data['summary']['overall_coverage_rate']}"
        )
        return 0

    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_md.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    out_md.write_text(md_text, encoding="utf-8", newline="\n")
    print(f"[DASHBOARD] 已輸出 {out_json} 與 {out_md}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
