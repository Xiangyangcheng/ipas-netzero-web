#!/usr/bin/env python3
from __future__ import annotations
import json, os, re, sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Set, Tuple

ROOT = Path(os.getenv("HERMES_REPO_ROOT", Path.cwd())).resolve()
BANK_DIR = ROOT / "data" / "question_bank"
SIM_THRESHOLD = float(os.getenv("HERMES_SIMILARITY_THRESHOLD", "0.70"))
VALID_EXAMS = {"IPAS", "IPMVP"}
REQUIRED_FIELDS = {
    "question_id", "exam", "topic", "question_type", "stem",
    "options", "answer", "explanation", "source_url", "created_at",
    "difficulty", "status"
}

def bilingual_similarity(text_a: str, text_b: str) -> float:
    def tokens(t: str) -> Set[str]:
        cleaned = re.sub(r"[^\w\u4e00-\u9fff]", "", t.lower())
        cjk = re.findall(r"[\u4e00-\u9fff]", cleaned)
        bg = {cjk[i] + cjk[i + 1] for i in range(len(cjk) - 1)}
        if len(cjk) == 1:
            bg.add(cjk[0])
        en = set(re.findall(r"[a-z0-9_]+", t.lower()))
        return bg | en
    ta, tb = tokens(text_a), tokens(text_b)
    return len(ta & tb) / len(ta | tb) if (ta and tb) else 0.0

def validate_record(item: Dict[str, Any]) -> Tuple[bool, str]:
    missing = REQUIRED_FIELDS - set(item.keys())
    if missing:
        return False, f"缺少必填欄位: {sorted(missing)}"
    exam = str(item["exam"]).strip().upper()
    if exam not in VALID_EXAMS:
        return False, f"無效考科 {exam}（僅限 IPAS/IPMVP）"
    opts = item["options"]
    if not isinstance(opts, list) or len(opts) < 2:
        return False, "options 必須為至少 2 項的陣列"
    clean_opts = [str(o).strip() for o in opts]
    if any(not o for o in clean_opts) or len(set(clean_opts)) != len(clean_opts):
        return False, "options 存在空白或重複選項"
    ans = item["answer"]
    qtype = str(item["question_type"]).strip().lower()
    if qtype == "single":
        if not isinstance(ans, str) or ans.strip() not in clean_opts:
            return False, "單選題 answer 必須精準對應 options 之一"
    elif qtype == "multiple":
        if not isinstance(ans, list) or not ans or not set(ans).issubset(set(clean_opts)):
            return False, "多選題 answer 必須為 options 的非空子集"
    else:
        return False, f"不支援的題型: {qtype}"
    return True, "ok"

def upsert_questions(candidates: List[Dict[str, Any]]) -> Dict[str, int]:
    BANK_DIR.mkdir(parents=True, exist_ok=True)
    stats = {"inserted": 0, "updated_idempotent": 0, "rejected_similarity": 0, "rejected_schema": 0}

    by_exam: Dict[str, List[Dict[str, Any]]] = {"IPAS": [], "IPMVP": []}
    for q in candidates:
        ok, reason = validate_record(q)
        if not ok:
            print(f"  ❌ [SCHEMA_REJECT] {q.get('question_id', 'unknown')}: {reason}")
            stats["rejected_schema"] += 1
            continue
        by_exam[str(q["exam"]).strip().upper()].append(q)

    for exam, items in by_exam.items():
        if not items:
            continue
        bank_file = BANK_DIR / f"{exam.lower()}_question_bank.json"
        existing: List[Dict[str, Any]] = json.loads(bank_file.read_text(encoding="utf-8")) if bank_file.exists() else []
        id_map = {str(r["question_id"]): idx for idx, r in enumerate(existing)}

        for item in items:
            qid = str(item["question_id"]).strip()
            stem = str(item["stem"]).strip()

            # 1. 冪等 Upsert：若 question_id 已存在則更新（不重複新增）
            if qid in id_map:
                existing[id_map[qid]] = item
                stats["updated_idempotent"] += 1
                print(f"  🔄 [IDEMPOTENT_UPSERT] 既有題號更新: {qid}")
                continue

            # 2. 語意/2-gram 相似度 >= 0.70 攔截檢查
            dup_with = next((r["question_id"] for r in existing if bilingual_similarity(stem, str(r["stem"])) >= SIM_THRESHOLD), None)
            if dup_with:
                stats["rejected_similarity"] += 1
                print(f"  🚫 [SIMILARITY_BLOCK] 題幹與 {dup_with} 相似度 >= {SIM_THRESHOLD}，已攔截: {qid}")
                continue

            existing.append(item)
            id_map[qid] = len(existing) - 1
            stats["inserted"] += 1
            print(f"  ✅ [INSERTED] 新題入庫: {qid}")

        bank_file.write_text(json.dumps(existing, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"📊 C 題庫結算：新增={stats['inserted']} | 冪等更新={stats['updated_idempotent']} | 相似度攔截={stats['rejected_similarity']} | 契約退件={stats['rejected_schema']}")
    return stats

def run_self_test() -> int:
    now_iso = datetime.now(timezone.utc).isoformat()
    sample_batch = [
        {
            "question_id": "IPAS-2026-0001", "exam": "IPAS", "topic": "ISO 14064-1", "question_type": "single",
            "stem": "依據 ISO 14064-1 規範，組織溫室氣體盤查之範疇二（Scope 2）主要涵蓋何種排放源？",
            "options": ["外購電力與蒸氣間接排放", "公務車燃料燃燒直接排放", "員工上下班通勤排放", "產品廢棄掩埋處理排放"],
            "answer": "外購電力與蒸氣間接排放",
            "explanation": "範疇二為輸入電力、熱或蒸氣所產生之間接溫室氣體排放。",
            "source_url": "https://www.cca.gov.tw/news/1741.html", "created_at": now_iso, "difficulty": "medium", "status": "approved"
        },
        {
            "question_id": "IPAS-2026-0002", "exam": "IPAS", "topic": "ISO 14064-1", "question_type": "single",
            "stem": "依據 ISO 14064-1 規範，組織溫室氣體盤查的範疇二（Scope 2）主要涵蓋哪些排放源？",
            "options": ["外購電力與蒸氣間接排放", "廠區鍋爐天然氣排放", "冷媒逸散排放", "上游原料運輸排放"],
            "answer": "外購電力與蒸氣間接排放",
            "explanation": "高度相似題幹測試，應被 >= 0.70 門檻攔截。",
            "source_url": "https://www.cca.gov.tw/news/1741.html", "created_at": now_iso, "difficulty": "medium", "status": "approved"
        }
    ]
    upsert_questions(sample_batch)
    return 0

if __name__ == "__main__":
    if "--import-file" in sys.argv:
        idx = sys.argv.index("--import-file")
        target = Path(sys.argv[idx + 1])
        batch = json.loads(target.read_text(encoding="utf-8"))
        upsert_questions(batch)
        sys.exit(0)
    if "--self-test" in sys.argv:
        sys.exit(run_self_test())
    print("使用方式: python3 scripts/exam_maker.py --self-test")
