#!/usr/bin/env python3
"""NotebookLM 單元來源包建置器（W3-08）。

規格：
- 掃描 02_Structured_Notes/ 內所有結構化筆記，依「單元」分組，每個單元合併成一個 Markdown 檔。
- 檔首標註版本、產生時間戳（UTC ISO 8601）、來源 commit 與「筆記 ID 目錄」。
- 同時輸出 NotebookLM_Sources/manifest.json（含各檔筆記數與 SHA-256），供 GAS Drive 同步與每日對帳。
- 支援 --dry-run 與 DRY_RUN=true（不寫入任何檔案）。
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from lib.frontmatter import normalize_scalar, read_markdown_frontmatter  # noqa: E402

IGNORED_PARTS = {".git", ".migration_backup", ".trash", "export"}
SKIP_FILENAMES = {"README.md", "index.md", "首頁.md"}
SAFE_FILENAME_RE = re.compile(r"[^\w\-\u4e00-\u9fff]+")


def get_source_commit(repo_root: Path) -> str:
    proc = subprocess.run(
        ["git", "-C", str(repo_root), "rev-parse", "--short=12", "HEAD"],
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode == 0 and proc.stdout.strip():
        return proc.stdout.strip()
    return "unknown"


def get_version_string(repo_root: Path, config_path: Path) -> str:
    version_file = repo_root / "00_Meta" / "VERSION"
    if version_file.is_file():
        ver = version_file.read_text(encoding="utf-8-sig").strip()
        if ver:
            return ver
    if config_path.is_file():
        try:
            cfg = json.loads(config_path.read_text(encoding="utf-8-sig"))
            return f"schema-v{cfg.get('schema_version', '1')}"
        except (OSError, json.JSONDecodeError):
            pass
    return "v7.3"


def sanitize_unit_filename(unit: str) -> str:
    cleaned = SAFE_FILENAME_RE.sub("_", unit.strip()).strip("_")
    return f"{cleaned or '未分類'}.md"


def collect_unit_notes(notes_dir: Path, repo_root: Path) -> Dict[str, List[Dict[str, Any]]]:
    grouped: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    if not notes_dir.is_dir():
        return grouped

    for md in sorted(notes_dir.rglob("*.md")):
        if any(part in IGNORED_PARTS for part in md.parts):
            continue
        if md.name in SKIP_FILENAMES:
            continue

        fm, body, err = read_markdown_frontmatter(md)
        if err or fm is None:
            fm = {}
            try:
                body = md.read_text(encoding="utf-8-sig")
            except OSError:
                continue

        rel_path = md.relative_to(repo_root).as_posix() if md.is_relative_to(repo_root) else md.name
        unit = (
            normalize_scalar(fm.get("單元"))
            or normalize_scalar(fm.get("topic"))
            or (md.parent.name if md.parent != notes_dir else "")
            or "未分類"
        )
        note_id = normalize_scalar(fm.get("ID")) or normalize_scalar(fm.get("id")) or md.stem
        title = normalize_scalar(fm.get("title")) or normalize_scalar(fm.get("標題")) or md.stem
        updated = (
            normalize_scalar(fm.get("updated"))
            or normalize_scalar(fm.get("updated_at"))
            or normalize_scalar(fm.get("更新日期"))
            or normalize_scalar(fm.get("created"))
            or normalize_scalar(fm.get("created_at"))
            or normalize_scalar(fm.get("建立日期"))
            or ""
        )

        grouped[unit].append(
            {
                "note_id": note_id,
                "title": title,
                "unit": unit,
                "updated": updated,
                "rel_path": rel_path,
                "body": body.strip(),
            }
        )

    for unit in list(grouped.keys()):
        grouped[unit].sort(key=lambda item: (item["note_id"], item["rel_path"]))

    return dict(sorted(grouped.items(), key=lambda kv: kv[0]))


def render_unit_source_md(
    unit: str,
    notes: List[Dict[str, Any]],
    version: str,
    generated_at: str,
    source_commit: str,
) -> str:
    lines: List[str] = [
        f"# NotebookLM 來源包：{unit}",
        "",
        f"- 版本：`{version}`",
        f"- 產生時間（UTC）：`{generated_at}`",
        f"- 來源提交：`{source_commit}`",
        f"- 單元筆記數：{len(notes)}",
        "",
        "## 筆記 ID 目錄",
        "",
        "| 序號 | 筆記 ID | 標題 | 更新日期 | 來源路徑 |",
        "|---:|---|---|---|---|",
    ]
    for idx, note in enumerate(notes, start=1):
        lines.append(
            f"| {idx} | `{note['note_id']}` | {note['title']} | {note['updated'] or '-'} | `{note['rel_path']}` |"
        )

    lines.append("")
    for note in notes:
        lines.extend(
            [
                "---",
                "",
                f"## [{note['note_id']}] {note['title']}",
                "",
                f"> 來源路徑：`{note['rel_path']}`",
                "",
                note["body"] if note["body"] else "（此筆記尚無正文內容）",
                "",
            ]
        )

    return "\n".join(lines).rstrip() + "\n"


def build_sources(
    repo_root: Path,
    notes_dir: Path,
    output_dir: Path,
    config_path: Path,
    generated_at: str,
    dry_run: bool,
) -> Dict[str, Any]:
    version = get_version_string(repo_root, config_path)
    source_commit = get_source_commit(repo_root)
    grouped = collect_unit_notes(notes_dir, repo_root)

    file_entries: List[Dict[str, Any]] = []
    rendered_files: Dict[str, bytes] = {}

    for unit, notes in grouped.items():
        filename = sanitize_unit_filename(unit)
        # 避免不同單元名稱清理後檔名碰撞
        if filename in rendered_files:
            suffix = hashlib.sha256(unit.encode("utf-8")).hexdigest()[:6]
            filename = f"{filename[:-3]}_{suffix}.md"

        content_text = render_unit_source_md(
            unit=unit,
            notes=notes,
            version=version,
            generated_at=generated_at,
            source_commit=source_commit,
        )
        content_bytes = content_text.encode("utf-8")
        sha256_hex = hashlib.sha256(content_bytes).hexdigest()

        rendered_files[filename] = content_bytes
        file_entries.append(
            {
                "unit": unit,
                "filename": filename,
                "note_count": len(notes),
                "note_ids": [n["note_id"] for n in notes],
                "sha256": sha256_hex,
                "size_bytes": len(content_bytes),
            }
        )

    manifest = {
        "schema_version": "1",
        "version": version,
        "generated_at": generated_at,
        "source_commit": source_commit,
        "unit_count": len(file_entries),
        "total_notes": sum(item["note_count"] for item in file_entries),
        "files": file_entries,
    }

    if not dry_run:
        output_dir.mkdir(parents=True, exist_ok=True)
        for fname, raw_bytes in rendered_files.items():
            (output_dir / fname).write_bytes(raw_bytes)
        (output_dir / "manifest.json").write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
            newline="\n",
        )

    return manifest


def main(argv: List[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="依單元合併筆記產出 NotebookLM 來源包（W3-08）")
    parser.add_argument("--repo-root", default=".", help="倉庫根目錄")
    parser.add_argument("--notes-dir", default=None, help="結構化筆記目錄（預設 02_Structured_Notes）")
    parser.add_argument("--output-dir", default=None, help="輸出目錄（預設 NotebookLM_Sources）")
    parser.add_argument("--config", default=None, help="config.json 路徑")
    parser.add_argument("--timestamp", default=None, help="指定 ISO 8601 時間戳（測試可重現用）")
    parser.add_argument("--dry-run", action="store_true", help="乾跑模式（不寫入檔案）")
    args = parser.parse_args(argv)

    dry_run = args.dry_run or os.getenv("DRY_RUN", "false").lower() == "true"
    repo_root = Path(args.repo_root).resolve()
    notes_dir = Path(args.notes_dir).resolve() if args.notes_dir else repo_root / "02_Structured_Notes"
    output_dir = Path(args.output_dir).resolve() if args.output_dir else repo_root / "NotebookLM_Sources"
    config_path = Path(args.config).resolve() if args.config else repo_root / "schema" / "config.json"
    generated_at = args.timestamp or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    manifest = build_sources(
        repo_root=repo_root,
        notes_dir=notes_dir,
        output_dir=output_dir,
        config_path=config_path,
        generated_at=generated_at,
        dry_run=dry_run,
    )

    tag = "[DRY_RUN][NOTEBOOKLM]" if dry_run else "[NOTEBOOKLM]"
    print(
        f"{tag} units={manifest['unit_count']} total_notes={manifest['total_notes']} "
        f"version={manifest['version']} output={output_dir}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
