#!/usr/bin/env python3
from __future__ import annotations
import csv, json, os
from pathlib import Path

ROOT = Path(os.getenv("HERMES_REPO_ROOT", Path.cwd())).resolve()
BANK_DIR = ROOT / "data" / "question_bank"
OUT_DIR = ROOT / "exports"

def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    all_q = []
    for name in ("ipas", "ipmvp"):
        f = BANK_DIR / f"{name}_question_bank.json"
        if f.exists():
            all_q.extend(json.loads(f.read_text(encoding="utf-8")))
    (OUT_DIR / "hermes_question_bank_all.json").write_text(
        json.dumps(all_q, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    fields = ["question_id", "exam", "topic", "question_type", "stem", "options", "answer", "explanation", "source_url", "difficulty", "status", "created_at"]
    with (OUT_DIR / "hermes_question_bank_all.csv").open("w", encoding="utf-8-sig", newline="") as fp:
        w = csv.DictWriter(fp, fieldnames=fields)
        w.writeheader()
        for q in all_q:
            row = {k: (json.dumps(q.get(k), ensure_ascii=False) if isinstance(q.get(k), list) else q.get(k, "")) for k in fields}
            w.writerow(row)
    print(f"✅ 已匯出共 {len(all_q)} 題至 exports/hermes_question_bank_all.csv 與 .json")

if __name__ == "__main__":
    main()
