#!/usr/bin/env python3
"""週日弱點同步管線（W5-03）。

功能摘要：
- 依固定 21 欄位置索引讀取題庫 CSV（嚴禁使用 DictReader，避免第 15 與第 17 欄同名「題型」互相覆蓋）。
- 嚴格只擷取統計與索引中繼資料，絕不讀取或輸出題幹（第 4 欄）與正確答案（第 9 欄）。
- 結合弱項單元 JSON（低於 80 分或錯題率 > 20%）進行文字壓縮後，增量且冪等地合併寫入 `99_AgentOS/Weak_Points.md`。
- 整合配額與權杖防呆閘道（QuotaPreCheck -> SunSync / TrippedAlert -> NeedHuman）。
- 預設 DRY_RUN=true，僅於明確指定 --apply 或 DRY_RUN=false 時寫入輸出檔，且永不改寫來源 CSV。
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

SUN_SCHEDULE: dict[str, Any] = {
    "state": "SunSync",
    "weekday": 7,
    "hour": 22,
    "minute": 0,
    "timezone": "Asia/Taipei",
    "cron_utc": "0 14 * * 0",
}

DEFAULT_OUTPUT_REL = "99_AgentOS/Weak_Points.md"
MAX_SUMMARY_CHARS = 120
SYNC_BLOCK_START = "<!-- WAVE5_WEAK_SYNC:START -->"
SYNC_BLOCK_END = "<!-- WAVE5_WEAK_SYNC:END -->"
REVIEW_SECTION_HEADER = "## 七大主題複盤區"

SEVEN_TOPIC_SECTIONS: tuple[str, ...] = (
    "01_IPMVP_節能績效量測驗證",
    "02_ISO50001_能源管理與工程",
    "03_ISO14064_溫室氣體盤查",
    "04_ISO14067_產品碳足跡與CBAM",
    "05_台灣碳費_氣候法與減量額度",
    "06_iPAS_淨零碳規劃與財務評估",
    "07_綜合問答與其他",
)

EXPECTED_CSV_COLUMNS = 21
TAIPEI_TZ = timezone(timedelta(hours=8))

# 嚴禁輸出至弱點摘要的敏感欄位名稱（題幹與解答防外洩）
_FORBIDDEN_UNIT_KEYS = frozenset(
    {
        "題目",
        "stem",
        "question",
        "question_stem",
        "正確答案",
        "answer",
        "correct_answer",
        "選項 A",
        "選項 B",
        "選項 C",
        "選項 D",
        "解析",
        "explanation",
    }
)


def evaluate_quota_guard(
    quota_ratio: float = 0.0,
    github_pat: str | None = None,
    require_pat: bool = False,
    quota_warn_ratio: float = 0.90,
    quota_breaker_ratio: float = 0.95,
) -> dict[str, Any]:
    """評估週日弱點同步前的權杖與配額門檻狀態。"""
    if require_pat and not (github_pat or "").strip():
        return {
            "ok": False,
            "state": "TrippedAlert",
            "next_state": "NeedHuman",
            "reason": "missing_github_pat",
            "level": "red",
            "quota_ratio": quota_ratio,
        }
    if quota_ratio >= quota_breaker_ratio:
        return {
            "ok": False,
            "state": "TrippedAlert",
            "next_state": "NeedHuman",
            "reason": "quota_circuit_breaker_95",
            "level": "red",
            "quota_ratio": quota_ratio,
        }
    if quota_ratio >= quota_warn_ratio:
        return {
            "ok": False,
            "state": "TrippedAlert",
            "next_state": "NeedHuman",
            "reason": "quota_throttled_90",
            "level": "yellow",
            "quota_ratio": quota_ratio,
        }
    return {
        "ok": True,
        "state": "QuotaPreCheck",
        "next_state": "SunSync",
        "level": "normal",
        "quota_ratio": quota_ratio,
    }


def compress_note_text(text: str, max_chars: int = MAX_SUMMARY_CHARS) -> str:
    """將多行與連續空白壓縮為單一空白，超過長度上限時以「…」截斷。"""
    collapsed = re.sub(r"\s+", " ", str(text or "")).strip()
    if max_chars <= 0:
        return ""
    if len(collapsed) <= max_chars:
        return collapsed
    if max_chars == 1:
        return "…"
    return collapsed[: max_chars - 1].rstrip() + "…"


def _parse_int(raw: str) -> int:
    """安全解析整數欄位，空白或無效值回傳 0。"""
    cleaned = raw.strip().replace(",", "")
    if not cleaned:
        return 0
    try:
        return int(float(cleaned))
    except ValueError:
        return 0


def _parse_ratio_value(raw: Any) -> float | None:
    """解析小數（0.4）或百分比字串（'40%'）為 0.0~1.0 比例值。"""
    if raw is None:
        return None
    if isinstance(raw, (int, float)):
        val = float(raw)
        if val > 1.0:
            val = val / 100.0
        return max(0.0, min(1.0, val))
    if isinstance(raw, str):
        cleaned = raw.strip()
        if not cleaned:
            return None
        is_pct = cleaned.endswith("%")
        num_str = cleaned[:-1].strip() if is_pct else cleaned
        try:
            val = float(num_str)
        except ValueError:
            return None
        if is_pct or val > 1.0:
            val = val / 100.0
        return max(0.0, min(1.0, val))
    return None


def _escape_md_cell(text: str) -> str:
    """跳脫 Markdown 表格儲存格中的管線與換行符號。"""
    return text.replace("|", "\\|").replace("\r", " ").replace("\n", " ").strip()


def load_weak_items_from_csv(
    csv_path: Path,
    wrong_rate_threshold: float = 0.20,
    max_summary_chars: int = MAX_SUMMARY_CHARS,
) -> list[dict[str, Any]]:
    """依固定 21 欄位置索引讀取題庫 CSV 並篩選弱點題目索引。

    注意：
    - 必須以 utf-8-sig 開啟並使用 csv.reader 依位置索引解析（嚴禁 DictReader）。
    - 驗證表頭具 21 欄且第 15 欄（index 14）與第 17 欄（index 16）皆為「題型」。
    - 嚴格不讀取、不回傳第 4 欄（題目）與第 9 欄（正確答案）。
    """
    path = Path(csv_path)
    items: list[dict[str, Any]] = []

    with path.open("r", encoding="utf-8-sig", newline="") as fh:
        reader = csv.reader(fh)
        header = next(reader, None)
        if header is None:
            raise ValueError(f"CSV 檔案為空，缺少 21 欄表頭：{path}")
        if len(header) != EXPECTED_CSV_COLUMNS:
            raise ValueError(
                f"CSV 表頭欄位數不符：預期 {EXPECTED_CSV_COLUMNS} 欄，實際 {len(header)} 欄"
            )
        if header[14].strip() != "題型" or header[16].strip() != "題型":
            raise ValueError(
                f"CSV 表頭第 15 欄與第 17 欄皆須為「題型」，實際為 "
                f"header[14]={header[14]!r}, header[16]={header[16]!r}"
            )

        for row_num, row in enumerate(reader, start=2):
            if not any(cell.strip() for cell in row):
                continue
            if len(row) != EXPECTED_CSV_COLUMNS:
                raise ValueError(
                    f"CSV 第 {row_num} 列欄位數不符：預期 {EXPECTED_CSV_COLUMNS} 欄，實際 {len(row)} 欄"
                )

            item_id = row[0].strip()
            unit = compress_note_text(row[1].strip() or "未分類", max_summary_chars)
            difficulty = row[2].strip()
            status = row[12].strip()
            type_col_15 = row[14].strip()
            type_col_17 = row[16].strip()
            attempts = _parse_int(row[18])
            wrong_count = _parse_int(row[19])

            parsed_rate = _parse_ratio_value(row[20])
            if parsed_rate is None:
                wrong_rate = (wrong_count / attempts) if attempts > 0 else 0.0
            else:
                wrong_rate = parsed_rate
            wrong_rate = round(max(0.0, min(1.0, wrong_rate)), 4)

            mastery_score_100 = round(
                max(0.0, min(100.0, (1.0 - wrong_rate) * 100.0)), 2
            )

            is_weak = (
                status == "答錯"
                or (attempts > 0 and mastery_score_100 < 80.0)
                or wrong_rate > wrong_rate_threshold
            )
            if not is_weak:
                continue

            items.append(
                {
                    "id": item_id,
                    "unit": unit,
                    "difficulty": difficulty,
                    "status": status,
                    "question_type_15": type_col_15,
                    "question_type_17": type_col_17,
                    "attempts": attempts,
                    "wrong_count": wrong_count,
                    "wrong_rate": wrong_rate,
                    "mastery_score_100": mastery_score_100,
                }
            )

    items.sort(key=lambda item: (-item["wrong_rate"], -item["wrong_count"], item["id"]))
    return items


def load_weak_units_from_json(
    weak_topics_path: Path,
    max_summary_chars: int = MAX_SUMMARY_CHARS,
) -> list[dict[str, Any]]:
    """讀取弱項單元 JSON（支援 list 或 {'weak_topics': [...]}）並篩選需補強單元。"""
    path = Path(weak_topics_path)
    raw_data = json.loads(path.read_text(encoding="utf-8-sig"))

    raw_list: list[dict[str, Any]] = []
    if isinstance(raw_data, list):
        raw_list = [entry for entry in raw_data if isinstance(entry, dict)]
    elif isinstance(raw_data, dict):
        nested = raw_data.get("weak_topics")
        if isinstance(nested, list):
            raw_list = [entry for entry in nested if isinstance(entry, dict)]
        else:
            for alt_key in ("topics", "units"):
                alt = raw_data.get(alt_key)
                if isinstance(alt, list):
                    raw_list = [entry for entry in alt if isinstance(entry, dict)]
                    break

    weak_units: list[dict[str, Any]] = []
    for entry in raw_list:
        raw_rate = _parse_ratio_value(
            entry.get("wrong_rate")
            if entry.get("wrong_rate") is not None
            else entry.get("錯題率")
        )
        raw_mastery = entry.get("mastery_score_100")
        mastery_score: float | None = None
        if isinstance(raw_mastery, (int, float)):
            mastery_score = round(max(0.0, min(100.0, float(raw_mastery))), 2)
        elif isinstance(raw_mastery, str) and raw_mastery.strip():
            try:
                mastery_score = round(
                    max(0.0, min(100.0, float(raw_mastery.strip()))), 2
                )
            except ValueError:
                mastery_score = None

        if raw_rate is None and mastery_score is not None:
            raw_rate = round(max(0.0, min(1.0, (100.0 - mastery_score) / 100.0)), 4)
        if mastery_score is None and raw_rate is not None:
            mastery_score = round(max(0.0, min(100.0, (1.0 - raw_rate) * 100.0)), 2)

        wrong_rate = round(raw_rate, 4) if raw_rate is not None else 0.0
        mastery_val = mastery_score if mastery_score is not None else 100.0
        is_below_80 = bool(entry.get("is_below_80") is True)

        if not (is_below_80 or mastery_val < 80.0 or wrong_rate > 0.20):
            continue

        unit_raw = (
            entry.get("unit")
            or entry.get("topic")
            or entry.get("name")
            or entry.get("單元")
            or "未分類"
        )
        note_raw = (
            entry.get("note")
            or entry.get("summary")
            or entry.get("description")
            or entry.get("備註")
            or entry.get("建議")
            or ""
        )

        normalized: dict[str, Any] = {
            "unit": compress_note_text(str(unit_raw), max_summary_chars),
            "mastery_score_100": mastery_val,
            "wrong_rate": wrong_rate,
            "is_below_80": is_below_80 or mastery_val < 80.0,
            "note": compress_note_text(str(note_raw), max_summary_chars),
        }

        # 保留其餘安全統計欄位並對額外文字欄位套用壓縮，排除任何題幹／答案鍵值
        for key, value in entry.items():
            if key in _FORBIDDEN_UNIT_KEYS or key in normalized:
                continue
            if key in {"topic", "name", "單元", "錯題率"}:
                continue
            if isinstance(value, str):
                normalized[key] = compress_note_text(value, max_summary_chars)
            elif isinstance(value, (int, float, bool)) or value is None:
                normalized[key] = value

        weak_units.append(normalized)

    weak_units.sort(
        key=lambda u: (u["mastery_score_100"], -u["wrong_rate"], u["unit"])
    )
    return weak_units


def _render_batch_markdown(
    weak_units: list[dict[str, Any]],
    weak_items: list[dict[str, Any]],
    sync_date: str,
) -> str:
    """渲染單一同步日期批次的精簡 Markdown 區塊（不含題幹與正確答案）。"""
    batch_start = f"<!-- WAVE5_BATCH:{sync_date}:START -->"
    batch_end = f"<!-- WAVE5_BATCH:{sync_date}:END -->"

    lines: list[str] = [
        batch_start,
        f"### 批次 {sync_date}",
        f"- 弱項單元數：{len(weak_units)} ｜ 待補強題目索引數：{len(weak_items)}",
    ]

    if weak_units:
        lines.extend(
            [
                "",
                "#### 弱項單元摘要（< 80 分或錯題率 > 20%）",
                "| 單元 | 掌握度(100) | 錯題率 | 精簡備註 |",
                "| --- | ---: | ---: | --- |",
            ]
        )
        for unit_item in weak_units:
            unit_name = _escape_md_cell(
                compress_note_text(str(unit_item.get("unit", "未分類")))
            )
            mastery = float(unit_item.get("mastery_score_100", 0.0))
            wrong_pct = float(unit_item.get("wrong_rate", 0.0)) * 100.0
            note_text = _escape_md_cell(
                compress_note_text(
                    str(
                        unit_item.get("note")
                        or unit_item.get("summary")
                        or unit_item.get("description")
                        or "-"
                    )
                )
            )
            lines.append(
                f"| {unit_name} | {mastery:.2f} | {wrong_pct:.1f}% | {note_text or '-'} |"
            )

    if weak_items:
        lines.extend(
            [
                "",
                "#### 待補強題目索引（僅統計與中繼資料）",
                "| ID | 單元 | 難度 | 狀態 | 題型(15) | 題型(17) | 作答/錯題 | 錯題率 | 掌握度(100) |",
                "| --- | --- | --- | --- | --- | --- | ---: | ---: | ---: |",
            ]
        )
        for item in weak_items:
            qid = _escape_md_cell(str(item.get("id", "")))
            unit = _escape_md_cell(compress_note_text(str(item.get("unit", "未分類"))))
            diff = _escape_md_cell(str(item.get("difficulty", "") or "-"))
            status = _escape_md_cell(str(item.get("status", "") or "-"))
            qt15 = _escape_md_cell(str(item.get("question_type_15", "") or "-"))
            qt17 = _escape_md_cell(str(item.get("question_type_17", "") or "-"))
            attempts = int(item.get("attempts", 0))
            wrong_count = int(item.get("wrong_count", 0))
            wrong_pct = float(item.get("wrong_rate", 0.0)) * 100.0
            mastery = float(item.get("mastery_score_100", 0.0))
            lines.append(
                f"| {qid} | {unit} | {diff} | {status} | {qt15} | {qt17} | "
                f"{attempts}/{wrong_count} | {wrong_pct:.1f}% | {mastery:.2f} |"
            )

    if not weak_units and not weak_items:
        lines.append("- 本批次無待補強項目。")

    lines.append(batch_end)
    return "\n".join(lines)


def _render_seven_topic_review_skeleton() -> str:
    """產出七大主題複盤留空骨架（供人工複盤填寫，增量同步絕不覆寫既有筆記）。"""
    lines: list[str] = [REVIEW_SECTION_HEADER]
    for topic in SEVEN_TOPIC_SECTIONS:
        lines.append(f"### {topic}")
        lines.append("- 複盤筆記：")
        lines.append("")
    return "\n".join(lines).rstrip("\n")


def build_incremental_weak_points_markdown(
    existing_md: str,
    weak_units: list[dict[str, Any]],
    weak_items: list[dict[str, Any]],
    sync_date: str,
) -> str:
    """增量且冪等地合併週日弱點批次至既有的 Weak_Points.md 內容。

    規則：
    - 保留 SYNC_BLOCK_START / SYNC_BLOCK_END 外部所有手動筆記與歷史內容。
    - 若尚無七大主題複盤區，自動建立七大主題留空骨架供複盤，並於後續同步完整保留。
    - 同一 sync_date 重複執行時原地覆寫該批次，絕不產生重複條目。
    - 全文統一使用 LF（\\n）換行，且不包含題幹與明文解答。
    """
    normalized = existing_md.replace("\r\n", "\n").replace("\r", "\n")
    batch_block = _render_batch_markdown(weak_units, weak_items, sync_date)
    batch_start = f"<!-- WAVE5_BATCH:{sync_date}:START -->"
    batch_end = f"<!-- WAVE5_BATCH:{sync_date}:END -->"

    start_idx = normalized.find(SYNC_BLOCK_START)
    end_idx = normalized.find(SYNC_BLOCK_END)

    if start_idx != -1 and end_idx != -1 and start_idx < end_idx:
        before = normalized[:start_idx]
        inner = normalized[start_idx + len(SYNC_BLOCK_START) : end_idx]
        after = normalized[end_idx + len(SYNC_BLOCK_END) :]

        b_start_idx = inner.find(batch_start)
        b_end_idx = inner.find(batch_end)
        if b_start_idx != -1 and b_end_idx != -1 and b_start_idx < b_end_idx:
            updated_inner = (
                inner[:b_start_idx]
                + batch_block
                + inner[b_end_idx + len(batch_end) :]
            )
        else:
            existing_inner = inner.strip("\n")
            updated_inner = (
                f"{existing_inner}\n\n{batch_block}" if existing_inner else batch_block
            )

        merged = (
            f"{before}{SYNC_BLOCK_START}\n"
            f"{updated_inner.strip(chr(10))}\n"
            f"{SYNC_BLOCK_END}{after}"
        )
    else:
        sync_section = f"{SYNC_BLOCK_START}\n{batch_block}\n{SYNC_BLOCK_END}"
        if normalized.strip():
            merged = f"{normalized.rstrip(chr(10))}\n\n{sync_section}\n"
        else:
            merged = f"# 弱點追蹤清單（Weak Points）\n\n{sync_section}\n"

    if REVIEW_SECTION_HEADER not in merged:
        merged = f"{merged.rstrip(chr(10))}\n\n{_render_seven_topic_review_skeleton()}\n"

    merged = merged.replace("\r\n", "\n").replace("\r", "\n")
    if not merged.endswith("\n"):
        merged += "\n"
    return merged


def run_sunday_weak_sync(
    repo_root: Path,
    csv_path: Path | None = None,
    weak_topics_path: Path | None = None,
    output_path: Path | None = None,
    sync_date: str = "2026-12-06",
    quota_ratio: float = 0.0,
    github_pat: str | None = None,
    require_pat: bool = False,
    dry_run: bool = True,
) -> dict[str, Any]:
    """執行週日弱點同步主流程（含配額防呆、增量合併與 DRY_RUN 保護）。"""
    guard = evaluate_quota_guard(
        quota_ratio=quota_ratio,
        github_pat=github_pat,
        require_pat=require_pat,
    )
    if not guard["ok"]:
        return {
            "ok": False,
            "state": "TrippedAlert",
            "next_state": "NeedHuman",
            "reason": guard["reason"],
            "guard": guard,
            "wrote": False,
            "dry_run": dry_run,
        }

    root = Path(repo_root)
    target_out = (
        Path(output_path) if output_path is not None else (root / DEFAULT_OUTPUT_REL)
    )

    weak_items: list[dict[str, Any]] = []
    if csv_path is not None and Path(csv_path).is_file():
        weak_items = load_weak_items_from_csv(Path(csv_path))

    weak_units: list[dict[str, Any]] = []
    if weak_topics_path is not None and Path(weak_topics_path).is_file():
        weak_units = load_weak_units_from_json(Path(weak_topics_path))

    existing_md = (
        target_out.read_text(encoding="utf-8-sig") if target_out.is_file() else ""
    )
    rendered = build_incremental_weak_points_markdown(
        existing_md=existing_md,
        weak_units=weak_units,
        weak_items=weak_items,
        sync_date=sync_date,
    )

    if dry_run:
        return {
            "ok": True,
            "state": "SunSync",
            "next_state": "Idle",
            "dry_run": True,
            "wrote": False,
            "weak_units_count": len(weak_units),
            "weak_items_count": len(weak_items),
            "markdown": rendered,
            "output_path": str(target_out),
            "guard": guard,
        }

    target_out.parent.mkdir(parents=True, exist_ok=True)
    with target_out.open("w", encoding="utf-8", newline="\n") as fh:
        fh.write(rendered)

    return {
        "ok": True,
        "state": "SunSync",
        "next_state": "Idle",
        "dry_run": False,
        "wrote": True,
        "weak_units_count": len(weak_units),
        "weak_items_count": len(weak_items),
        "markdown": rendered,
        "output_path": str(target_out),
        "guard": guard,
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
    """CLI 進入點：解析參數、執行週日弱點同步並輸出 JSON 摘要。"""
    default_date = datetime.now(TAIPEI_TZ).strftime("%Y-%m-%d")
    parser = argparse.ArgumentParser(description="週日弱點同步管線（W5-03）")
    parser.add_argument("--repo-root", type=Path, default=Path("."))
    parser.add_argument("--csv", dest="csv_path", type=Path, default=None)
    parser.add_argument(
        "--weak-topics", dest="weak_topics_path", type=Path, default=None
    )
    parser.add_argument("--output", dest="output_path", type=Path, default=None)
    parser.add_argument("--sync-date", type=str, default=default_date)
    parser.add_argument("--quota-ratio", type=float, default=0.0)
    parser.add_argument("--require-pat", action="store_true", default=False)
    parser.add_argument("--dry-run", action="store_true", default=False)
    parser.add_argument("--apply", action="store_true", default=False)

    args = parser.parse_args(argv)
    dry_run = _resolve_dry_run(args.dry_run, args.apply)
    github_pat = os.environ.get("GITHUB_PAT")

    result = run_sunday_weak_sync(
        repo_root=args.repo_root,
        csv_path=args.csv_path,
        weak_topics_path=args.weak_topics_path,
        output_path=args.output_path,
        sync_date=args.sync_date,
        quota_ratio=args.quota_ratio,
        github_pat=github_pat,
        require_pat=args.require_pat,
        dry_run=dry_run,
    )
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
