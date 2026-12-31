#!/usr/bin/env python3
"""將 Obsidian 題目匯出為附錄 A 21 欄 CSV 與附錄 F manifest.json（W2-03）。

特性：
- 嚴格依附錄 A 21 欄順序輸出（第 15 與第 17 欄標題皆為「題型」）。
- 依 ID 確定性排序，UTF-8 無 BOM、LF 換行，連跑兩次產生相同 SHA-256。
- 「狀態」「作答次數」「錯題次數」「錯題率」由 GAS 管理，Obsidian 側匯出時一律留白。
- 支援 --dry-run（或環境變數 DRY_RUN=true）預覽而不寫檔。
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import os
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Tuple

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from lib.frontmatter import normalize_scalar, read_markdown_frontmatter  # noqa: E402

IGNORED_PARTS = {"export", ".git", ".migration_backup", ".trash"}
SKIP_FILENAMES = {"README.md", "index.md", "首頁.md"}


def get_source_commit(repo_root: Path) -> str:
    proc = subprocess.run(
        ["git", "-C", str(repo_root), "rev-parse", "HEAD"],
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode == 0 and proc.stdout.strip():
        return proc.stdout.strip()
    return "unknown"


def collect_questions(questions_dir: Path) -> List[Tuple[str, str, Dict[str, Any]]]:
    records: List[Tuple[str, str, Dict[str, Any]]] = []
    if not questions_dir.is_dir():
        return records

    for md in sorted(questions_dir.rglob("*.md")):
        if any(part in IGNORED_PARTS for part in md.parts):
            continue
        if md.name in SKIP_FILENAMES:
            continue
        fm, _body, err = read_markdown_frontmatter(md)
        if err or fm is None:
            continue
        if fm.get("legacy") is True:
            continue
        qid = normalize_scalar(fm.get("ID"))
        if not qid:
            continue
        records.append((qid, md.relative_to(questions_dir).as_posix(), fm))

    records.sort(key=lambda item: (item[0], item[1]))
    return records


def build_row_21(fm: Dict[str, Any]) -> List[str]:
    """依附錄 A 固定 21 欄位置建構資料列（Obsidian 側統計四欄留白）。"""
    qtype = normalize_scalar(fm.get("題型"))
    qtype_col17 = normalize_scalar(fm.get("題型2")) or qtype
    return [
        normalize_scalar(fm.get("ID")),            # 1: ID
        normalize_scalar(fm.get("單元")),          # 2: 單元
        normalize_scalar(fm.get("難度")),          # 3: 難度
        normalize_scalar(fm.get("題目")),          # 4: 題目
        normalize_scalar(fm.get("選項 A")),        # 5: 選項 A
        normalize_scalar(fm.get("選項 B")),        # 6: 選項 B
        normalize_scalar(fm.get("選項 C")),        # 7: 選項 C
        normalize_scalar(fm.get("選項 D")),        # 8: 選項 D
        normalize_scalar(fm.get("正確答案")),      # 9: 正確答案
        normalize_scalar(fm.get("解析")),          # 10: 解析
        normalize_scalar(fm.get("建立日期")),      # 11: 建立日期
        normalize_scalar(fm.get("法規依據")),      # 12: 法規依據
        "",                                        # 13: 狀態（僅 GAS 批改）
        normalize_scalar(fm.get("備註")),          # 14: 備註
        qtype,                                     # 15: 題型
        normalize_scalar(fm.get("時效至")),        # 16: 時效至
        qtype_col17,                               # 17: 題型（第二欄）
        normalize_scalar(fm.get("來源段落ID")),    # 18: 來源段落ID
        "",                                        # 19: 作答次數（僅 GAS）
        "",                                        # 20: 錯題次數（僅 GAS）
        "",                                        # 21: 錯題率（僅 GAS）
    ]


def render_csv_bytes(headers: List[str], records: List[Tuple[str, str, Dict[str, Any]]]) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(headers)
    for _qid, _rel, fm in records:
        writer.writerow(build_row_21(fm))
    return buf.getvalue().encode("utf-8")


def main(argv: List[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="產出 21 欄題庫 CSV 與 manifest.json")
    parser.add_argument("--repo-root", default=".", help="倉庫根目錄")
    parser.add_argument("--config", default=None, help="config.json 路徑")
    parser.add_argument("--questions-dir", default=None, help="題目目錄（預設 03_Mock_Exams）")
    parser.add_argument("--output-dir", default=None, help="輸出目錄（預設 03_Mock_Exams/export）")
    parser.add_argument("--dry-run", action="store_true", help="乾跑模式（僅計算雜湊不寫檔）")
    args = parser.parse_args(argv)

    dry_run = args.dry_run or os.getenv("DRY_RUN", "false").lower() == "true"
    repo_root = Path(args.repo_root).resolve()
    config_path = Path(args.config).resolve() if args.config else repo_root / "schema" / "config.json"
    questions_dir = Path(args.questions_dir).resolve() if args.questions_dir else repo_root / "03_Mock_Exams"
    output_dir = Path(args.output_dir).resolve() if args.output_dir else questions_dir / "export"

    config = json.loads(config_path.read_text(encoding="utf-8"))
    headers: List[str] = list(config["csv_headers_21"])
    if len(headers) != 21:
        print(f"[ERROR] config.json csv_headers_21 必須恰為 21 欄（目前 {len(headers)}）", file=sys.stderr)
        return 1

    records = collect_questions(questions_dir)
    csv_bytes = render_csv_bytes(headers, records)
    sha256_hex = hashlib.sha256(csv_bytes).hexdigest()

    manifest = {
        "schema_version": str(config.get("schema_version", "1")),
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "row_count": len(records),
        "sha256": sha256_hex,
        "source_commit": get_source_commit(repo_root),
        "headers": headers,
    }

    if dry_run:
        print(f"[DRY_RUN][BUILD_CSV] row_count={len(records)} sha256={sha256_hex}")
        return 0

    output_dir.mkdir(parents=True, exist_ok=True)
    csv_path = output_dir / "questions_latest.csv"
    manifest_path = output_dir / "manifest.json"
    csv_path.write_bytes(csv_bytes)
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[BUILD_CSV] 已輸出 {csv_path}（{len(records)} 筆，sha256={sha256_hex}）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
