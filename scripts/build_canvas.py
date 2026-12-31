#!/usr/bin/env python3
"""Obsidian 單元 Canvas 自動建置器（W5-04）。

功能：
- 為每個單元產生一張符合 JSON Canvas 1.0 規格的 `.canvas`（結構：單元 → 筆記 → 題目）。
- 同步產出 `00_Meta/canvas/Canvas索引.md`，所有連到 canvas 的 wikilink 皆含 `.canvas` 副檔名。
- 節點與邊 ID 採確定性雜湊，連跑兩次輸出位元組完全一致。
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
from typing import Any, Dict, List, Set

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from lib.frontmatter import (  # noqa: E402
    extract_wikilink_target,
    normalize_scalar,
    read_markdown_frontmatter,
)

IGNORED_PARTS = {"export", ".git", ".migration_backup", ".trash", "templates"}
SKIP_FILENAMES = {"README.md", "index.md", "首頁.md"}


def _stable_id(prefix: str, key: str) -> str:
    digest = hashlib.sha256(f"{prefix}:{key}".encode("utf-8")).hexdigest()[:12]
    return f"{prefix}-{digest}"


def sanitize_canvas_filename(unit: str) -> str:
    cleaned = re.sub(r'[\\/:*?"<>|\s]+', "_", unit.strip()).strip("_.")
    if not cleaned:
        cleaned = "未分類"
    return f"{cleaned}.canvas"


def _collect_md(directory: Path) -> List[Path]:
    if not directory.is_dir():
        return []
    return [
        p
        for p in sorted(directory.rglob("*.md"))
        if not any(part in IGNORED_PARTS for part in p.parts) and p.name not in SKIP_FILENAMES
    ]


def build_unit_canvases(
    notes_dir: Path,
    questions_dir: Path,
    repo_root: Path,
    output_dir: Path,
    generated_at: str,
    dry_run: bool,
) -> Dict[str, Any]:
    unit_notes: Dict[str, List[Dict[str, str]]] = defaultdict(list)
    unit_questions: Dict[str, List[Dict[str, str]]] = defaultdict(list)

    for nfile in _collect_md(notes_dir):
        fm, _body, err = read_markdown_frontmatter(nfile)
        if err or fm is None:
            fm = {}
        title = normalize_scalar(fm.get("title")) or nfile.stem
        unit = normalize_scalar(fm.get("單元")) or normalize_scalar(fm.get("topic")) or nfile.parent.name or "未分類"
        rel = nfile.relative_to(repo_root).as_posix() if nfile.is_relative_to(repo_root) else nfile.name
        unit_notes[unit].append({"stem": nfile.stem, "title": title, "unit": unit, "path": rel})

    for qfile in _collect_md(questions_dir):
        fm, _body, err = read_markdown_frontmatter(qfile)
        if err or fm is None or fm.get("legacy") is True:
            continue
        qid = normalize_scalar(fm.get("ID"))
        if not qid:
            continue
        unit = normalize_scalar(fm.get("單元")) or "未分類"
        rel = qfile.relative_to(repo_root).as_posix() if qfile.is_relative_to(repo_root) else qfile.name
        src_raw = normalize_scalar(fm.get("來源筆記"))
        src_target = extract_wikilink_target(src_raw) if src_raw else ""
        src_clean = (src_target or "").removesuffix(".md").lstrip("/")
        unit_questions[unit].append(
            {
                "id": qid,
                "unit": unit,
                "path": rel,
                "source_target": src_clean,
                "source_basename": src_clean.rsplit("/", 1)[-1] if "/" in src_clean else src_clean,
            }
        )

    all_units = sorted(set(unit_notes.keys()) | set(unit_questions.keys()))
    used_filenames: Set[str] = set()
    rendered_canvases: Dict[str, Dict[str, Any]] = {}
    entries: List[Dict[str, Any]] = []

    for unit in all_units:
        notes = sorted(unit_notes.get(unit, []), key=lambda item: item["path"])
        questions = sorted(unit_questions.get(unit, []), key=lambda item: (item["id"], item["path"]))

        fname = sanitize_canvas_filename(unit)
        if fname in used_filenames:
            suffix = hashlib.sha256(unit.encode("utf-8")).hexdigest()[:6]
            fname = f"{fname[:-7]}_{suffix}.canvas"
        used_filenames.add(fname)

        nodes: List[Dict[str, Any]] = []
        edges: List[Dict[str, Any]] = []

        unit_node_id = _stable_id("unit", unit)
        unit_summary_text = (
            f"# {unit}\n\n"
            f"- 筆記數：{len(notes)}\n"
            f"- 題目數：{len(questions)}\n"
            f"- 結構：單元 → 筆記 → 題目"
        )
        nodes.append(
            {
                "id": unit_node_id,
                "type": "text",
                "text": unit_summary_text,
                "x": 0,
                "y": 0,
                "width": 320,
                "height": 180,
                "color": "6",
            }
        )

        note_lookup: Dict[str, str] = {}
        for idx, note in enumerate(notes):
            nid = _stable_id("note", note["path"])
            nodes.append(
                {
                    "id": nid,
                    "type": "file",
                    "file": note["path"],
                    "x": 420,
                    "y": idx * 170,
                    "width": 340,
                    "height": 130,
                    "color": "4",
                }
            )
            edges.append(
                {
                    "id": _stable_id("edge", f"{unit_node_id}->{nid}"),
                    "fromNode": unit_node_id,
                    "fromSide": "right",
                    "toNode": nid,
                    "toSide": "left",
                    "label": "包含筆記",
                }
            )
            rel_no_ext = note["path"].removesuffix(".md")
            note_lookup[note["stem"]] = nid
            note_lookup[note["title"]] = nid
            note_lookup[rel_no_ext] = nid

        for idx, q in enumerate(questions):
            qid_node = _stable_id("q", q["path"])
            nodes.append(
                {
                    "id": qid_node,
                    "type": "file",
                    "file": q["path"],
                    "x": 860,
                    "y": idx * 150,
                    "width": 320,
                    "height": 115,
                    "color": "1",
                }
            )
            parent_id = (
                note_lookup.get(q["source_target"])
                or note_lookup.get(q["source_basename"])
                or unit_node_id
            )
            edge_label = "衍生題目" if parent_id != unit_node_id else "單元題目"
            edges.append(
                {
                    "id": _stable_id("edge", f"{parent_id}->{qid_node}"),
                    "fromNode": parent_id,
                    "fromSide": "right",
                    "toNode": qid_node,
                    "toSide": "left",
                    "label": edge_label,
                }
            )

        canvas_obj = {"nodes": nodes, "edges": edges}
        rendered_canvases[fname] = canvas_obj
        entries.append(
            {
                "unit": unit,
                "filename": fname,
                "note_count": len(notes),
                "question_count": len(questions),
                "node_count": len(nodes),
                "edge_count": len(edges),
            }
        )

    rel_dir = output_dir.relative_to(repo_root).as_posix() if output_dir.is_relative_to(repo_root) else "00_Meta/canvas"
    index_lines: List[str] = [
        "# 單元知識地圖 Canvas 總覽",
        "",
        f"> 最後建置（UTC）：`{generated_at}`｜結構：`單元 → 筆記 → 題目`",
        "> 導覽：[[00_Meta/儀表板|學習儀表板]]｜[[00_Meta/題目索引|題目靜態總索引]]",
        "",
        "| 單元 | Canvas 地圖連結（含 `.canvas`） | 筆記數 | 題目數 | 節點數 | 連線數 |",
        "|---|---|---:|---:|---:|---:|",
    ]
    if entries:
        for item in entries:
            c_link = f"[[{rel_dir}/{item['filename']}|{item['unit']}.canvas]]"
            index_lines.append(
                f"| {item['unit']} | {c_link} | {item['note_count']} | "
                f"{item['question_count']} | {item['node_count']} | {item['edge_count']} |"
            )
    else:
        index_lines.append("| （尚無單元資料） | - | 0 | 0 | 0 | 0 |")
    index_lines.append("")
    index_md = "\n".join(index_lines)

    if not dry_run:
        output_dir.mkdir(parents=True, exist_ok=True)
        for fname, canvas_obj in rendered_canvases.items():
            (output_dir / fname).write_text(
                json.dumps(canvas_obj, ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
                newline="\n",
            )
        (output_dir / "Canvas索引.md").write_text(index_md, encoding="utf-8", newline="\n")

    return {
        "unit_count": len(entries),
        "entries": entries,
        "output_dir": str(output_dir),
    }


def main(argv: List[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="為每個單元產出 Obsidian Canvas 與索引（W5-04）")
    parser.add_argument("--repo-root", default=".", help="倉庫根目錄")
    parser.add_argument("--notes-dir", default=None, help="筆記目錄（預設 02_Structured_Notes）")
    parser.add_argument("--questions-dir", default=None, help="題目目錄（預設 03_Mock_Exams）")
    parser.add_argument("--output-dir", default=None, help="輸出目錄（預設 00_Meta/canvas）")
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
    notes_dir = Path(args.notes_dir).resolve() if args.notes_dir else repo_root / "02_Structured_Notes"
    questions_dir = Path(args.questions_dir).resolve() if args.questions_dir else repo_root / "03_Mock_Exams"
    output_dir = Path(args.output_dir).resolve() if args.output_dir else repo_root / "00_Meta" / "canvas"
    generated_at = args.timestamp or dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    result = build_unit_canvases(
        notes_dir=notes_dir,
        questions_dir=questions_dir,
        repo_root=repo_root,
        output_dir=output_dir,
        generated_at=generated_at,
        dry_run=dry_run,
    )

    tag = "[DRY_RUN][CANVAS]" if dry_run else "[CANVAS]"
    print(f"{tag} units={result['unit_count']} output={output_dir}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
