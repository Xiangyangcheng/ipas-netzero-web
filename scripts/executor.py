#!/usr/bin/env python3
from __future__ import annotations
import json, os, sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(os.getenv("HERMES_REPO_ROOT", Path.cwd())).resolve()
BANK_DIR = ROOT / "data" / "question_bank"
SCORE_LOG = ROOT / "data" / "scores" / "attempt_ledger.json"
REPORT_DIR = ROOT / "content" / "99_模擬考與弱點分析"
PASS_SCORE = int(os.getenv("HERMES_PASS_SCORE", "80"))

def check_answer(qtype: str, user_ans: Any, correct_ans: Any) -> bool:
    if user_ans is None:
        return False
    if qtype == "multiple":
        return isinstance(user_ans, list) and set(map(str, user_ans)) == set(map(str, correct_ans))
    return str(user_ans).strip() == str(correct_ans).strip()

def write_weakness_note(rec: Dict[str, Any]) -> Path:
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    day_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    note_path = REPORT_DIR / f"{day_str}_{rec['exam']}_{rec['attempt_id']}.md"
    if note_path.exists():
        return note_path
    weak_md = "\n".join(f"- **{t}**（建議優先複習對應法規與標準筆記）" for t in rec["weak_topics"]) or "- 無錯題弱點，表現優異！"
    wrong_details = [r for r in rec["question_results"] if not r["correct"]]
    detail_md = "\n".join(f"  - `{w['question_id']}` [{w['topic']}]：作答 `{w['user_answer']}` → 正解 `{w['correct_answer']}`" for w in wrong_details) or "  - 全部答對！"
    content = (
        f"---\ntitle: \"{rec['exam']} 模擬考成績與弱點分析 ({rec['attempt_id']})\"\n"
        f"domain: {rec['exam']}\ntopic: \"模擬考弱點診斷\"\nsource: \"Hermes-D-Executor\"\n"
        f"source_date: \"{day_str}\"\ncreated_at: \"{rec['submitted_at']}\"\nstatus: completed\n---\n\n"
        f"# {rec['exam']} 模擬考結果報告（{rec['attempt_id']}）\n\n"
        f"- **總分**：{rec['total_score']} / 100（合格門檻：{PASS_SCORE} 分）\n"
        f"- **判定狀態**：`{rec['pass_status']}`（答對 {rec['correct_count']}/{rec['total_questions']} 題）\n\n"
        f"## 弱點主題統計\n{weak_md}\n\n## 錯題明細\n{detail_md}\n"
    )
    note_path.write_text(content, encoding="utf-8")
    return note_path

def grade_submission(attempt_id: str, exam: str, answers: Dict[str, Any], timed_out: bool = False, zero_authorized: bool = False) -> Dict[str, Any]:
    exam_up = exam.strip().upper()
    ledger = json.loads(SCORE_LOG.read_text(encoding="utf-8")) if SCORE_LOG.exists() else {"attempts": {}}
    attempts = ledger.setdefault("attempts", {})
    if attempt_id in attempts:
        print(f"  ⏭️ [IDEMPOTENT_RETURN] {attempt_id} 已存在，直接回傳既有成績（防重複計分/通知）。")
        return attempts[attempt_id]
    if timed_out and not answers:
        st = "zero_authorized" if zero_authorized else "missing_submission_alert"
        rec = {"attempt_id": attempt_id, "exam": exam_up, "submitted_at": datetime.now(timezone.utc).isoformat(), "total_score": 0 if zero_authorized else None, "pass_status": "FAIL" if zero_authorized else "PENDING_REVIEW", "question_results": [], "weak_topics": [], "alert_required": not zero_authorized, "policy_state": st}
        attempts[attempt_id] = rec
        SCORE_LOG.write_text(json.dumps(ledger, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"  ⚠️ [SYS-010_GUARD] 逾時未交卷：{attempt_id} -> {st}")
        return rec
    bf = BANK_DIR / f"{exam_up.lower()}_question_bank.json"
    bank = json.loads(bf.read_text(encoding="utf-8")) if bf.exists() else []
    q_results: List[Dict[str, Any]] = []
    weak_set = set()
    ok_cnt = 0
    for q in bank:
        qid = str(q["question_id"])
        u_ans = answers.get(qid)
        is_ok = check_answer(str(q.get("question_type", "single")), u_ans, q["answer"])
        if is_ok:
            ok_cnt += 1
        else:
            weak_set.add(str(q.get("topic", "未分類")))
        q_results.append({"question_id": qid, "topic": q.get("topic"), "correct": is_ok, "user_answer": u_ans, "correct_answer": q["answer"]})
    total = len(bank)
    score = round((ok_cnt / total) * 100, 1) if total else 0.0
    rec = {
        "attempt_id": attempt_id, "exam": exam_up, "submitted_at": datetime.now(timezone.utc).isoformat(),
        "total_questions": total, "correct_count": ok_cnt, "total_score": score,
        "pass_status": "PASS" if score >= PASS_SCORE else "FAIL",
        "question_results": q_results, "weak_topics": sorted(weak_set),
    }
    attempts[attempt_id] = rec
    SCORE_LOG.write_text(json.dumps(ledger, ensure_ascii=False, indent=2), encoding="utf-8")
    nf = write_weakness_note(rec)
    print(f"  ✅ [GRADED] {attempt_id} ({exam_up}) | 分數={score}/100 ({ok_cnt}/{total}) | 狀態={rec['pass_status']} | 弱點={rec['weak_topics']} | 報告={nf.name}")
    return rec

if __name__ == "__main__":
    if "--e2e-demo" in sys.argv:
        ipas_bank = json.loads((BANK_DIR / "ipas_question_bank.json").read_text(encoding="utf-8"))
        ipas_ans = {q["question_id"]: q["answer"] for q in ipas_bank}
        ipas_ans["IPAS-2026-0009"] = "至少削減 50% 以上"  # 故意答錯 1 題 (7/8 = 87.5 分 -> PASS)
        grade_submission("MOCK-IPAS-001", "IPAS", ipas_ans)
        grade_submission("MOCK-IPAS-001", "IPAS", {})  # 驗證重送冪等攔截

        ipmvp_bank = json.loads((BANK_DIR / "ipmvp_question_bank.json").read_text(encoding="utf-8"))
        ipmvp_ans = {q["question_id"]: q["answer"] for q in ipmvp_bank}
        ipmvp_ans["IPMVP-2026-0003"] = "錯誤選項"  # 故意答錯 2 題 (5/7 = 71.4 分 -> FAIL)
        ipmvp_ans["IPMVP-2026-0005"] = "錯誤選項"
        grade_submission("MOCK-IPMVP-001", "IPMVP", ipmvp_ans)
