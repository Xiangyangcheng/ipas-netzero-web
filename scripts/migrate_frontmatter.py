#!/usr/bin/env python3
"""既有筆記與題目 Frontmatter 冪等遷移工具（W2-04）。

特性：
- 預設 --dry-run（不修改任何檔案）；正式寫入需明確傳 --apply（或 DRY_RUN=false）。
- 寫入前先備份受影響檔案至 .migration_backup/<timestamp>/。
- 冪等設計：連跑兩次正式執行，第二次變更數必為 0。
- 無法自動補齊必填欄位的檔案會標記 legacy: true 以豁免嚴格驗證，並列於遷移報告。
"""
from __future__ import annotations

import argparse
import datetime as dt
import os
import re
import shutil
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from lib.frontmatter import (  # noqa: E402
    dump_frontmatter,
    is_valid_date_str,
    normalize_scalar,
    parse_frontmatter,
)

IGNORED_PARTS = {
    ".git",
    ".obsidian",
    ".obsidian-tablet",
    ".obsidian-mobile",
    ".trash",
    ".migration_backup",
    "export",
    "node_modules",
    "__pycache__",
}
SKIP_FILENAMES = {"README.md", "index.md", "首頁.md"}

NOTE_KEY_ORDER = [
    "title",
    "單元",
    "domain",
    "topic",
    "source",
    "source_date",
    "created_at",
    "status",
    "tags",
    "summary",
    "版本",
    "schema_version",
    "legacy",
]

QUESTION_KEY_ORDER = [
    "ID",
    "單元",
    "難度",
    "題目",
    "選項 A",
    "選項 B",
    "選項 C",
    "選項 D",
    "正確答案",
    "解析",
    "建立日期",
    "法規依據",
    "狀態",
    "備註",
    "題型",
    "時效至",
    "題型2",
    "來源段落ID",
    "作答次數",
    "錯題次數",
    "錯題率",
    "來源筆記",
    "版本",
    "schema_version",
    "legacy",
]

REQUIRED_QUESTION_FIELDS = [
    "ID",
    "單元",
    "難度",
    "題目",
    "選項 A",
    "選項 B",
    "選項 C",
    "選項 D",
    "正確答案",
    "建立日期",
    "題型",
    "來源筆記",
]


def _infer_domain(path: Path, existing: str) -> str:
    if existing:
        return existing
    joined = path.as_posix().upper()
    if "IPMVP" in joined:
        return "IPMVP"
    if "IPAS" in joined or "科目一" in path.as_posix() or "科目二" in path.as_posix() or "碳" in path.as_posix():
        return "IPAS"
    return "COMMON"


def _infer_date(path: Path, fm: Dict[str, Any]) -> str:
    for key in ("created_at", "date", "source_date", "建立日期"):
        val = normalize_scalar(fm.get(key))
        if val and is_valid_date_str(val):
            return val
        if val and len(val) >= 10 and is_valid_date_str(val[:10]):
            return val[:10]
    m = re.search(r"(\d{4}-\d{2}-\d{2})", path.name)
    if m and is_valid_date_str(m.group(1)):
        return m.group(1)
    mtime = dt.datetime.fromtimestamp(path.stat().st_mtime, tz=dt.timezone.utc)
    return mtime.date().isoformat()


def migrate_note_dict(path: Path, fm: Dict[str, Any], mark_legacy: bool) -> Tuple[Dict[str, Any], List[str]]:
    new_fm = dict(fm)
    notes: List[str] = []

    if not normalize_scalar(new_fm.get("title")):
        new_fm["title"] = path.stem
        notes.append("補齊 title")

    if not normalize_scalar(new_fm.get("單元")):
        unit = normalize_scalar(new_fm.get("topic")) or path.parent.name or "未分類"
        new_fm["單元"] = unit
        notes.append("補齊 單元")

    domain = _infer_domain(path, normalize_scalar(new_fm.get("domain")))
    if normalize_scalar(new_fm.get("domain")) != domain:
        new_fm["domain"] = domain
        notes.append("補齊 domain")

    created = _infer_date(path, new_fm)
    if normalize_scalar(new_fm.get("created_at")) != created:
        new_fm["created_at"] = created
        notes.append("正規化 created_at")

    if not normalize_scalar(new_fm.get("版本")):
        new_fm["版本"] = "1.0"
        notes.append("補齊 版本")

    if normalize_scalar(new_fm.get("schema_version")) != "1":
        new_fm["schema_version"] = "1"
        notes.append("設定 schema_version=1")

    if mark_legacy and new_fm.get("legacy") is not True:
        new_fm["legacy"] = True
        notes.append("標記 legacy=true")
    elif not mark_legacy and new_fm.get("legacy") is True:
        # 已補齊全部必填欄位時移除 legacy 豁免
        new_fm.pop("legacy", None)
        notes.append("移除 legacy 標記（已達標）")

    return new_fm, notes


def migrate_question_dict(path: Path, fm: Dict[str, Any], mark_legacy: bool) -> Tuple[Dict[str, Any], List[str]]:
    new_fm = dict(fm)
    notes: List[str] = []

    created = normalize_scalar(new_fm.get("建立日期"))
    if created and len(created) >= 10 and is_valid_date_str(created[:10]) and created != created[:10]:
        new_fm["建立日期"] = created[:10]
        notes.append("正規化 建立日期")

    qtype = normalize_scalar(new_fm.get("題型"))
    ans = normalize_scalar(new_fm.get("正確答案"))
    if qtype == "複選題" and ans:
        cleaned = "".join(sorted(set(re.sub(r"[\s,、;/]+", "", ans.upper()))))
        if cleaned and all(c in "ABCD" for c in cleaned) and cleaned != ans:
            new_fm["正確答案"] = cleaned
            notes.append(f"正規化複選答案 {ans}->{cleaned}")

    if not normalize_scalar(new_fm.get("版本")):
        new_fm["版本"] = "1.0"
        notes.append("補齊 版本")

    if normalize_scalar(new_fm.get("schema_version")) != "1":
        new_fm["schema_version"] = "1"
        notes.append("設定 schema_version=1")

    missing = [k for k in REQUIRED_QUESTION_FIELDS if not normalize_scalar(new_fm.get(k))]
    if missing or mark_legacy:
        if new_fm.get("legacy") is not True:
            new_fm["legacy"] = True
            notes.append(f"標記 legacy=true（缺欄位：{', '.join(missing) if missing else '指定保留'}）")
    elif new_fm.get("legacy") is True:
        new_fm.pop("legacy", None)
        notes.append("移除 legacy 標記（已達標）")

    return new_fm, notes


def process_file(
    path: Path,
    kind: str,
    mark_legacy: bool,
) -> Tuple[bool, Optional[str], List[str]]:
    """處理單一檔案。回傳 (changed, new_content, actions)。"""
    raw = path.read_text(encoding="utf-8-sig")
    normalized_raw = raw.replace("\r\n", "\n")
    fm, body, err = parse_frontmatter(normalized_raw)
    if err:
        return False, None, [f"跳過（YAML 解析失敗：{err}）"]

    base_fm = fm if fm is not None else {}
    # 移除舊筆記偶見的開頭多餘分隔線（---\n---\n）
    cleaned_body = re.sub(r"^---[ \t]*\n+", "", body) if fm is not None else body

    if kind == "question":
        migrated_fm, actions = migrate_question_dict(path, base_fm, mark_legacy)
        key_order = QUESTION_KEY_ORDER
    else:
        migrated_fm, actions = migrate_note_dict(path, base_fm, mark_legacy)
        key_order = NOTE_KEY_ORDER

    new_content = dump_frontmatter(migrated_fm, key_order=key_order) + cleaned_body
    if new_content == normalized_raw:
        return False, None, []
    return True, new_content, actions or ["格式化 Frontmatter"]


def collect_md(directory: Path) -> List[Path]:
    if not directory.is_dir():
        return []
    out: List[Path] = []
    for p in sorted(directory.rglob("*.md")):
        if any(part in IGNORED_PARTS for part in p.parts):
            continue
        if p.name in SKIP_FILENAMES:
            continue
        out.append(p)
    return out


def render_report(
    dry_run: bool,
    backup_dir: Optional[Path],
    scanned: int,
    changed_items: List[Tuple[str, List[str]]],
    skipped_items: List[Tuple[str, List[str]]],
) -> str:
    now_utc = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    lines = [
        "# Frontmatter 資料遷移報告（W2-04）",
        "",
        f"- 執行時間（UTC）：{now_utc}",
        f"- 模式：{'DRY_RUN（僅預覽，未修改檔案）' if dry_run else 'APPLY（正式寫入）'}",
        f"- 備份路徑：{backup_dir if backup_dir else '無（未寫入變更）'}",
        f"- 掃描檔案數：{scanned}",
        f"- 變更檔案數：{len(changed_items)}",
        f"- 異常跳過數：{len(skipped_items)}",
        "",
    ]
    if changed_items:
        lines.append("## 變更明細")
        lines.append("")
        for rel, acts in changed_items:
            lines.append(f"- `{rel}`：{'；'.join(acts)}")
        lines.append("")
    if skipped_items:
        lines.append("## 異常跳過")
        lines.append("")
        for rel, acts in skipped_items:
            lines.append(f"- `{rel}`：{'；'.join(acts)}")
        lines.append("")
    return "\n".join(lines)


def main(argv: List[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="冪等遷移筆記與題目 Frontmatter（預設 --dry-run）")
    parser.add_argument("--repo-root", default=".", help="倉庫根目錄")
    parser.add_argument("--notes-dir", default=None, help="筆記目錄（預設 02_Structured_Notes）")
    parser.add_argument("--questions-dir", default=None, help="題目目錄（預設 03_Mock_Exams）")
    parser.add_argument("--backup-root", default=None, help="備份根目錄（預設 .migration_backup）")
    parser.add_argument("--report", default=None, help="選填：輸出遷移報告 Markdown 路徑")
    parser.add_argument("--mark-legacy", action="store_true", help="強制將掃描檔案標記 legacy: true")
    mode_group = parser.add_mutually_exclusive_group()
    mode_group.add_argument("--dry-run", action="store_true", help="乾跑模式（預設）")
    mode_group.add_argument("--apply", action="store_true", help="正式寫入變更（會先備份）")
    args = parser.parse_args(argv)

    # 預設為 dry-run；除非明確 --apply 或環境變數 DRY_RUN=false（且未傳 --dry-run）
    if args.apply:
        dry_run = False
    elif args.dry_run:
        dry_run = True
    else:
        dry_run = os.getenv("DRY_RUN", "true").lower() != "false"

    repo_root = Path(args.repo_root).resolve()
    notes_dir = Path(args.notes_dir).resolve() if args.notes_dir else repo_root / "02_Structured_Notes"
    questions_dir = Path(args.questions_dir).resolve() if args.questions_dir else repo_root / "03_Mock_Exams"
    backup_root = Path(args.backup_root).resolve() if args.backup_root else repo_root / ".migration_backup"

    targets: List[Tuple[Path, str]] = []
    for p in collect_md(notes_dir):
        targets.append((p, "note"))
    for p in collect_md(questions_dir):
        targets.append((p, "question"))

    ts = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    backup_session: Optional[Path] = None
    changed_items: List[Tuple[str, List[str]]] = []
    skipped_items: List[Tuple[str, List[str]]] = []

    for path, kind in targets:
        rel = (
            path.relative_to(repo_root).as_posix()
            if path.is_relative_to(repo_root)
            else path.name
        )
        changed, new_content, actions = process_file(path, kind, args.mark_legacy)
        if not changed and actions:
            skipped_items.append((rel, actions))
            continue
        if changed and new_content is not None:
            changed_items.append((rel, actions))
            if not dry_run:
                if backup_session is None:
                    backup_session = backup_root / ts
                    backup_session.mkdir(parents=True, exist_ok=True)
                dest_bak = backup_session / rel
                dest_bak.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(path, dest_bak)
                path.write_text(new_content, encoding="utf-8", newline="\n")

    report_md = render_report(dry_run, backup_session, len(targets), changed_items, skipped_items)
    if args.report:
        rep_path = Path(args.report).resolve()
        rep_path.parent.mkdir(parents=True, exist_ok=True)
        rep_path.write_text(report_md, encoding="utf-8", newline="\n")

    print(
        f"[MIGRATE] mode={'DRY_RUN' if dry_run else 'APPLY'} | "
        f"scanned={len(targets)} | changed={len(changed_items)} | skipped={len(skipped_items)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
