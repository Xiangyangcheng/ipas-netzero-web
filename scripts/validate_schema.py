#!/usr/bin/env python3
"""題目與筆記 Frontmatter 及 21 欄 CSV 規格驗證器（W2-02，依附錄 A）。

檢查規則：
1. 標記 legacy: true 的檔案豁免嚴格驗證（會於摘要回報數量）。
2. 題目驗證：必填欄位、ID 格式與唯一性、難度、題型、選項 A-D 非空、正確答案與題型一致性、
   複選題連續升冪不重複格式（如 AC）、建立日期／時效至格式、狀態值、統計欄合法性、
   題型與題型2 一致性、來源筆記 wikilink 存在性、解析為空輸出警告。
3. 筆記驗證：必填欄位（title、單元、domain、created_at、版本、schema_version）、日期與狀態。
4. 可選驗證 21 欄 CSV（一律依欄位位置解析，絕不用欄名字典）。
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Set, Tuple

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from lib.frontmatter import (  # noqa: E402
    extract_wikilink_target,
    is_valid_date_str,
    normalize_scalar,
    read_markdown_frontmatter,
)

ID_RE = re.compile(r"^(?:Q-[0-9]+|O-[0-9]{8}-[0-9]{3,})$")
VALID_OPTION_LETTERS = {"A", "B", "C", "D"}
IGNORED_PARTS = {
    ".git",
    ".obsidian",
    ".obsidian-tablet",
    ".obsidian-mobile",
    ".trash",
    ".migration_backup",
    "node_modules",
    "__pycache__",
    "export",
}
SKIP_FILENAMES = {"README.md", "index.md", "首頁.md"}


def load_config(config_path: Path) -> Dict[str, Any]:
    return json.loads(config_path.read_text(encoding="utf-8"))


def build_vault_note_index(vault_roots: List[Path]) -> Tuple[Set[str], Set[str]]:
    """建立知識庫所有 Markdown 筆記索引（檔名不含副檔名，及相對路徑不含副檔名）。"""
    stems: Set[str] = set()
    rel_paths: Set[str] = set()
    for root in vault_roots:
        if not root.is_dir():
            continue
        for md in root.rglob("*.md"):
            if any(part in IGNORED_PARTS for part in md.parts):
                continue
            stems.add(md.stem)
            rel = md.relative_to(root).with_suffix("").as_posix()
            rel_paths.add(rel)
    return stems, rel_paths


def resolve_wikilink_exists(target: str, stems: Set[str], rel_paths: Set[str]) -> bool:
    clean = target.strip().removesuffix(".md").lstrip("/")
    if clean in stems or clean in rel_paths:
        return True
    if "/" in clean:
        base = clean.rsplit("/", 1)[-1]
        if base in stems:
            return True
    return False


def validate_answer_and_type(
    qtype: str,
    answer: str,
    options: Dict[str, str],
    valid_types: Set[str],
) -> List[str]:
    errs: List[str] = []
    if qtype not in valid_types:
        errs.append(f"題型無效：'{qtype}'（允許：{sorted(valid_types)}）")
        return errs

    if not answer:
        errs.append("正確答案為空")
        return errs

    if re.search(r"[\s,、;/]", answer):
        errs.append(f"正確答案格式錯誤：'{answer}'（不可含空白或分隔符號，複選題請寫成連續升冪字母如 AC）")
        return errs

    if not all(ch in VALID_OPTION_LETTERS for ch in answer):
        errs.append(f"正確答案不在選項 A-D 內：'{answer}'")
        return errs

    for ch in answer:
        if not options.get(ch, "").strip():
            errs.append(f"正確答案包含空白選項 '{ch}'")

    if qtype == "單選題":
        if len(answer) != 1:
            errs.append(f"題型為單選題但正確答案為 '{answer}'（應恰為 A-D 單一字母）")
    elif qtype == "複選題":
        if len(answer) < 2 or len(answer) > 4:
            errs.append(f"複選題正確答案長度不符：'{answer}'（須為 2 到 4 個不重複升冪字母）")
        elif len(set(answer)) != len(answer):
            errs.append(f"複選題正確答案含重複字母：'{answer}'")
        elif "".join(sorted(answer)) != answer:
            errs.append(f"複選題正確答案未按升冪連續書寫：'{answer}'（應為 '{''.join(sorted(answer))}'）")

    return errs


def validate_question_file(
    path: Path,
    config: Dict[str, Any],
    stems: Set[str],
    rel_paths: Set[str],
    seen_ids: Dict[str, Path],
) -> Tuple[List[str], List[str], bool]:
    """驗證單一題目 Markdown 檔。回傳 (errors, warnings, is_legacy)。"""
    errors: List[str] = []
    warnings: List[str] = []
    fm, _body, parse_err = read_markdown_frontmatter(path)
    if parse_err:
        return [f"{path}: {parse_err}"], [], False
    if fm is None:
        return [f"{path}: 缺少 YAML frontmatter"], [], False
    if fm.get("legacy") is True:
        return [], [], True

    required_keys = [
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
        "版本",
        "schema_version",
    ]
    for key in required_keys:
        if key not in fm or normalize_scalar(fm.get(key)) == "":
            errors.append(f"{path}: 缺少必填欄位 '{key}'")

    qid = normalize_scalar(fm.get("ID"))
    if qid:
        if not ID_RE.match(qid):
            errors.append(f"{path}: ID 格式不符 '{qid}'（應為 Q-數字 或 O-YYYYMMDD-NNN）")
        if qid in seen_ids:
            errors.append(f"{path}: ID 重複 '{qid}'（已存在於 {seen_ids[qid]}）")
        else:
            seen_ids[qid] = path

    valid_diffs = set(config.get("difficulties", ["中級", "進階"]))
    diff = normalize_scalar(fm.get("難度"))
    if diff and diff not in valid_diffs:
        errors.append(f"{path}: 難度 '{diff}' 不在設定清單 {sorted(valid_diffs)} 內")

    options = {
        "A": normalize_scalar(fm.get("選項 A")),
        "B": normalize_scalar(fm.get("選項 B")),
        "C": normalize_scalar(fm.get("選項 C")),
        "D": normalize_scalar(fm.get("選項 D")),
    }
    qtype = normalize_scalar(fm.get("題型"))
    qtype2 = normalize_scalar(fm.get("題型2")) or normalize_scalar(fm.get("題型（第二欄）"))
    if qtype and qtype2 and qtype2 != qtype:
        errors.append(f"{path}: 題型不一致（第 15 欄 '{qtype}' != 第 17 欄 '{qtype2}'）")

    answer = normalize_scalar(fm.get("正確答案"))
    if qtype or answer:
        for msg in validate_answer_and_type(
            qtype, answer, options, set(config.get("question_types", ["單選題", "複選題"]))
        ):
            errors.append(f"{path}: {msg}")

    if normalize_scalar(fm.get("解析")) == "":
        warnings.append(f"{path}: '解析' 欄位為空（附錄 A 建議必填）")

    created = normalize_scalar(fm.get("建立日期"))
    if created and not is_valid_date_str(created):
        errors.append(f"{path}: 建立日期格式錯誤 '{created}'（應為 YYYY-MM-DD）")

    valid_until = normalize_scalar(fm.get("時效至"))
    if valid_until and not is_valid_date_str(valid_until):
        errors.append(f"{path}: 時效至格式錯誤 '{valid_until}'（應為 YYYY-MM-DD 或空白）")

    status = normalize_scalar(fm.get("狀態"))
    valid_statuses = set(config.get("answer_statuses", ["答對", "答錯", ""]))
    if status and status not in valid_statuses:
        errors.append(f"{path}: 狀態值無效 '{status}'（僅允許：答對、答錯或空白）")

    attempts_raw = normalize_scalar(fm.get("作答次數"))
    wrong_raw = normalize_scalar(fm.get("錯題次數"))
    attempts_val: int | None = None
    if attempts_raw:
        if not attempts_raw.isdigit():
            errors.append(f"{path}: 作答次數必須為非負整數（目前：'{attempts_raw}'）")
        else:
            attempts_val = int(attempts_raw)
    if wrong_raw:
        if not wrong_raw.isdigit():
            errors.append(f"{path}: 錯題次數必須為非負整數（目前：'{wrong_raw}'）")
        elif attempts_val is not None and int(wrong_raw) > attempts_val:
            errors.append(f"{path}: 錯題次數（{wrong_raw}）不可大於作答次數（{attempts_val}）")

    src_note = normalize_scalar(fm.get("來源筆記"))
    if src_note:
        target = extract_wikilink_target(src_note)
        if not target:
            errors.append(f"{path}: 來源筆記 '{src_note}' 必須為 Obsidian wikilink（例如 [[筆記名稱]]）")
        elif not resolve_wikilink_exists(target, stems, rel_paths):
            errors.append(f"{path}: 來源筆記 wikilink 失效：找不到 '{target}'")

    sv = normalize_scalar(fm.get("schema_version"))
    expected_sv = str(config.get("schema_version", "1"))
    if sv and sv != expected_sv:
        errors.append(f"{path}: schema_version '{sv}' 不符預期 '{expected_sv}'")

    return errors, warnings, False


def validate_note_file(path: Path, config: Dict[str, Any]) -> Tuple[List[str], List[str], bool]:
    """驗證單一結構化筆記 Markdown 檔。回傳 (errors, warnings, is_legacy)。"""
    errors: List[str] = []
    warnings: List[str] = []
    fm, _body, parse_err = read_markdown_frontmatter(path)
    if parse_err:
        return [f"{path}: {parse_err}"], [], False
    if fm is None:
        return [f"{path}: 缺少 YAML frontmatter"], [], False
    if fm.get("legacy") is True:
        return [], [], True

    for key in ("title", "單元", "domain", "created_at", "版本", "schema_version"):
        if key not in fm or normalize_scalar(fm.get(key)) == "":
            errors.append(f"{path}: 筆記缺少必填欄位 '{key}'")

    created = normalize_scalar(fm.get("created_at"))
    if created and not is_valid_date_str(created):
        errors.append(f"{path}: created_at 格式錯誤 '{created}'（應為 YYYY-MM-DD）")

    status = normalize_scalar(fm.get("status"))
    valid_note_statuses = set(config.get("note_statuses", ["draft", "active", "archived", "legacy_imported"]))
    if status and status not in valid_note_statuses:
        errors.append(f"{path}: status '{status}' 不在允許清單 {sorted(valid_note_statuses)} 內")

    sv = normalize_scalar(fm.get("schema_version"))
    expected_sv = str(config.get("schema_version", "1"))
    if sv and sv != expected_sv:
        errors.append(f"{path}: schema_version '{sv}' 不符預期 '{expected_sv}'")

    return errors, warnings, False


def validate_csv_file(csv_path: Path, config: Dict[str, Any]) -> Tuple[List[str], List[str]]:
    """按固定欄位位置（0..20）驗證 21 欄 CSV，絕不使用欄名字典。"""
    errors: List[str] = []
    warnings: List[str] = []
    expected_headers = list(config["csv_headers_21"])
    valid_diffs = set(config.get("difficulties", ["中級", "進階"]))
    valid_types = set(config.get("question_types", ["單選題", "複選題"]))
    valid_statuses = set(config.get("answer_statuses", ["答對", "答錯", ""]))

    with csv_path.open("r", encoding="utf-8-sig", newline="") as fp:
        reader = csv.reader(fp)
        rows = list(reader)

    if not rows:
        return [f"{csv_path}: CSV 檔案為空"], []

    header = [c.strip() for c in rows[0]]
    if header != expected_headers:
        return [f"{csv_path}: 標題列與附錄 A 21 欄規格不符（實際 {len(header)} 欄）"], []

    seen_ids: Set[str] = set()
    for idx, row in enumerate(rows[1:], start=2):
        if len(row) != 21:
            errors.append(f"{csv_path}:{idx}: 欄位數為 {len(row)}（應為 21）")
            continue
        qid = row[0].strip()
        unit = row[1].strip()
        diff = row[2].strip()
        stem = row[3].strip()
        opts = {"A": row[4].strip(), "B": row[5].strip(), "C": row[6].strip(), "D": row[7].strip()}
        ans = row[8].strip()
        expl = row[9].strip()
        created = row[10].strip()
        status = row[12].strip()
        qtype15 = row[14].strip()
        valid_until = row[15].strip()
        qtype17 = row[16].strip()

        if not qid or not ID_RE.match(qid):
            errors.append(f"{csv_path}:{idx}: ID 無效 '{qid}'")
        elif qid in seen_ids:
            errors.append(f"{csv_path}:{idx}: ID 重複 '{qid}'")
        else:
            seen_ids.add(qid)

        if not unit:
            errors.append(f"{csv_path}:{idx}: 單元為空")
        if diff not in valid_diffs:
            errors.append(f"{csv_path}:{idx}: 難度無效 '{diff}'")
        if not stem:
            errors.append(f"{csv_path}:{idx}: 題目為空")
        for k, v in opts.items():
            if not v:
                errors.append(f"{csv_path}:{idx}: 選項 {k} 為空")
        for msg in validate_answer_and_type(qtype15, ans, opts, valid_types):
            errors.append(f"{csv_path}:{idx}: {msg}")
        if not expl:
            warnings.append(f"{csv_path}:{idx}: 解析為空")
        if created and not is_valid_date_str(created):
            errors.append(f"{csv_path}:{idx}: 建立日期格式錯誤 '{created}'")
        if status and status not in valid_statuses:
            errors.append(f"{csv_path}:{idx}: 狀態無效 '{status}'")
        if valid_until and not is_valid_date_str(valid_until):
            errors.append(f"{csv_path}:{idx}: 時效至格式錯誤 '{valid_until}'")
        if qtype17 and qtype17 != qtype15:
            warnings.append(f"{csv_path}:{idx}: 第 17 欄題型 '{qtype17}' 與第 15 欄 '{qtype15}' 不一致")

    return errors, warnings


def collect_md_files(directory: Path) -> List[Path]:
    if not directory.is_dir():
        return []
    files: List[Path] = []
    for p in sorted(directory.rglob("*.md")):
        if any(part in IGNORED_PARTS for part in p.parts):
            continue
        if p.name in SKIP_FILENAMES:
            continue
        files.append(p)
    return files


def main(argv: List[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="驗證題目、筆記與 21 欄 CSV 是否符合附錄 A 規格")
    parser.add_argument("--repo-root", default=".", help="倉庫根目錄")
    parser.add_argument("--config", default=None, help="config.json 路徑")
    parser.add_argument("--questions-dir", default=None, help="題目目錄（預設 03_Mock_Exams）")
    parser.add_argument("--notes-dir", default=None, help="筆記目錄（預設 02_Structured_Notes）")
    parser.add_argument("--vault-root", default=None, help="wikilink 查詢根目錄（預設同 repo-root）")
    parser.add_argument("--csv", default=None, help="選填：額外驗證指定 21 欄 CSV")
    args = parser.parse_args(argv)

    repo_root = Path(args.repo_root).resolve()
    config_path = Path(args.config).resolve() if args.config else repo_root / "schema" / "config.json"
    questions_dir = Path(args.questions_dir).resolve() if args.questions_dir else repo_root / "03_Mock_Exams"
    notes_dir = Path(args.notes_dir).resolve() if args.notes_dir else repo_root / "02_Structured_Notes"
    vault_root = Path(args.vault_root).resolve() if args.vault_root else repo_root

    config = load_config(config_path)
    stems, rel_paths = build_vault_note_index([vault_root, notes_dir])

    all_errors: List[str] = []
    all_warnings: List[str] = []
    seen_ids: Dict[str, Path] = {}
    q_checked = 0
    q_legacy = 0
    n_checked = 0
    n_legacy = 0

    for qfile in collect_md_files(questions_dir):
        errs, warns, is_leg = validate_question_file(qfile, config, stems, rel_paths, seen_ids)
        if is_leg:
            q_legacy += 1
        else:
            q_checked += 1
        all_errors.extend(errs)
        all_warnings.extend(warns)

    for nfile in collect_md_files(notes_dir):
        errs, warns, is_leg = validate_note_file(nfile, config)
        if is_leg:
            n_legacy += 1
        else:
            n_checked += 1
        all_errors.extend(errs)
        all_warnings.extend(warns)

    if args.csv:
        c_errs, c_warns = validate_csv_file(Path(args.csv).resolve(), config)
        all_errors.extend(c_errs)
        all_warnings.extend(c_warns)

    for w in all_warnings:
        print(f"[WARN] {w}")
    for e in all_errors:
        print(f"[ERROR] {e}", file=sys.stderr)

    print(
        f"[VALIDATE_SCHEMA] 題目檢查={q_checked}（legacy 豁免={q_legacy}） | "
        f"筆記檢查={n_checked}（legacy 豁免={n_legacy}） | "
        f"錯誤={len(all_errors)} | 警告={len(all_warnings)}"
    )
    return 1 if all_errors else 0


if __name__ == "__main__":
    sys.exit(main())
