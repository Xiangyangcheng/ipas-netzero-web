import json
import os
import re
import sys
from collections import Counter
from pathlib import Path

import gspread
from google.oauth2.service_account import Credentials
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

SHEET_ID = "15NRHrfJUflCJM36m1GY4daKZmuypwVDolrcN2mEIstE"
TARGET_GID = 555666777
SIMILARITY_THRESHOLD = 0.70

EXPECTED_HEADERS = [
    "ID", "單元", "難度", "題目",
    "選項 A", "選項 B", "選項 C", "選項 D",
    "正確答案", "解析", "建立日期"
]
VALID_ANSWERS = {"A", "B", "C", "D"}
VALID_DIFFICULTIES = {"基礎", "中級", "進階"}


def get_worksheet():
    sa_path = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS", str(Path.home() / ".gcp_sa.json"))
    if not Path(sa_path).exists():
        raise FileNotFoundError(f"找不到 Google 服務帳戶憑證：{sa_path}")

    scopes = [
        "https://www.googleapis.com/auth/spreadsheets",
        "https://www.googleapis.com/auth/drive",
    ]
    creds = Credentials.from_service_account_file(sa_path, scopes=scopes)
    gc = gspread.authorize(creds)
    sh = gc.open_by_key(SHEET_ID)

    for ws in sh.worksheets():
        if ws.id == TARGET_GID:
            return ws
    return sh.sheet1


def normalize_text(text: str) -> str:
    """去除空白、標點與題號前綴，提升中文語意與字面比對精準度。"""
    t = re.sub(r"\s+", "", str(text))
    t = re.sub(r"[，。、；：「」『』（）\(\)\[\]\?\？\!\！\.\,\-\_]", "", t)
    return t.lower()


def main():
    try:
        ws = get_worksheet()
    except Exception as e:
        print(f"⚠️ 無法連線 Google Sheets (略過雲端比對或採用離線模式): {e}")
        return

    all_values = ws.get_all_values()

    if not all_values:
        print("⚠️ 試算表為空，寫入標準標題列...")
        ws.append_row(EXPECTED_HEADERS)
        return

    headers = [h.strip() for h in all_values[0]]
    if headers[:11] != EXPECTED_HEADERS:
        print(f"⚠️ 警告：標題列不完全一致！目前為 {headers}，預期為 {EXPECTED_HEADERS}")

    rows = all_values[1:]
    if not rows:
        print("ℹ️ 目前題庫尚無資料列。")
        return

    valid_records = []
    rows_to_delete = []  # 儲存 1-based 的試算表列號
    corrupted_logs = []

    # 第一階段：欄位完整性與防崩潰健檢
    for idx, row in enumerate(rows, start=2):
        # 補齊不足 11 欄的列
        padded = row + [""] * (11 - len(row))
        q_id, unit, diff, question, opt_a, opt_b, opt_c, opt_d, ans, exp, created = [
            c.strip() for c in padded[:11]
        ]

        errors = []
        if not q_id or not unit or not question:
            errors.append("核心欄位(ID/單元/題目)為空")
        if not all([opt_a, opt_b, opt_c, opt_d]):
            errors.append("四個選項不完整")
        if ans.upper() not in VALID_ANSWERS:
            errors.append(f"正確答案格式異常({ans})")
        if diff and diff not in VALID_DIFFICULTIES:
            errors.append(f"難度標籤異常({diff})")

        if errors:
            corrupted_logs.append({"row": idx, "id": q_id, "errors": errors})
            rows_to_delete.append(idx)
            continue

        # 組合題目＋選項進行相似度比對
        combined_text = normalize_text(f"{question} {opt_a} {opt_b} {opt_c} {opt_d}")
        valid_records.append({
            "row": idx,
            "id": q_id,
            "unit": unit,
            "question": question,
            "text": combined_text,
            "clean_row": [
                q_id, unit, diff or "中級",
                question.replace("\n", " "),
                opt_a.replace("\n", " "),
                opt_b.replace("\n", " "),
                opt_c.replace("\n", " "),
                opt_d.replace("\n", " "),
                ans.upper(),
                exp.replace("\n", " "),
                created
            ]
        })

    # 第二階段：70% 相似度查重（保留較早出現的題目，標記後方重複題）
    duplicate_logs = []
    removed_units = Counter()

    if len(valid_records) >= 2:
        corpus = [r["text"] for r in valid_records]
        # 使用字元 2~4 gram 對中文法規與技術名詞極為敏銳
        vectorizer = TfidfVectorizer(analyzer="char", ngram_range=(2, 4))
        tfidf_matrix = vectorizer.fit_transform(corpus)
        sim_matrix = cosine_similarity(tfidf_matrix)

        kept_indices = []
        for i in range(len(valid_records)):
            is_dup = False
            for j in kept_indices:
                score = float(sim_matrix[i, j])
                if score >= SIMILARITY_THRESHOLD:
                    is_dup = True
                    duplicate_logs.append({
                        "removed_row": valid_records[i]["row"],
                        "removed_id": valid_records[i]["id"],
                        "similar_to_id": valid_records[j]["id"],
                        "similarity": round(score * 100, 1),
                        "unit": valid_records[i]["unit"],
                        "question": valid_records[i]["question"][:40] + "..."
                    })
                    rows_to_delete.append(valid_records[i]["row"])
                    removed_units[valid_records[i]["unit"]] += 1
                    break
            if not is_dup:
                kept_indices.append(i)

    # 由下往上刪除異常與重複列（避免列號偏移）
    for r_idx in sorted(set(rows_to_delete), reverse=True):
        ws.delete_rows(r_idx)

    # 輸出健檢與補題需求報告（供 Hermes Agent 讀取並自動補題）
    audit_report = {
        "total_scanned": len(rows),
        "deleted_corrupted": len(corrupted_logs),
        "deleted_duplicates": len(duplicate_logs),
        "refill_needed_by_unit": dict(removed_units),
        "duplicate_details": duplicate_logs,
        "corrupted_details": corrupted_logs,
    }

    report_path = Path.home() / "vault" / "03_Mock_Exams" / "last_audit_report.json"
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(audit_report, ensure_ascii=False, indent=2), encoding="utf-8")

    print(json.dumps(audit_report, ensure_ascii=False, indent=2))
    if removed_units:
        print(f"\n⚠️ 偵測到 {sum(removed_units.values())} 題重複並已移除，請依 refill_needed_by_unit 立即補題！")
    else:
        print("\n✅ 題庫查重與系統欄位健檢通過，無 70% 以上重複題或崩潰風險。")


if __name__ == "__main__":
    main()
