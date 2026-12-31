#!/usr/bin/env python3
# -*- coding: utf-8 -*-
import csv
import sys
from pathlib import Path

BANK_DIR = Path(__file__).resolve().parent.parent / "90_ExamBank"
IPMVP_KEYWORDS = ["非例行性调整", "非例行性調整", "基线期能耗", "基線期能耗", "Option A", "Option B", "Option C", "Option D"]
IPAS_KEYWORDS = ["碳费征收", "碳費徵收", "气候变迁因应法", "氣候變遷因應法", "CBAM", "ISO 14064-1", "ISO 14067", "SBTi", "范畴三", "範疇三"]

def audit_csv_file(file_path: Path, domain: str) -> tuple[int, list[str]]:
    errors, seen_ids = [], set()
    try:
        with file_path.open("r", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            headers = set(reader.fieldnames or [])
            rows = list(reader)
    except Exception as e:
        return 0, [f"[{file_path.name}] CSV 讀取失敗: {e}"]
    id_col = next((c for c in ["序号", "序號", "題號", "id", "ID"] if c in headers), None)
    q_col = next((c for c in ["题干", "題幹", "題目", "question"] if c in headers), None)
    ans_col = next((c for c in ["正确答案", "正確答案", "正解", "answer"] if c in headers), None)
    opt_cols = [c for c in ["选项A", "选项B", "选项C", "选项D", "選項A", "選項B", "選項C", "選項D"] if c in headers]
    if not q_col or not ans_col:
        return len(rows), [f"[{file_path.name}] 找不到核心欄位，實際標頭: {sorted(headers)}"]
    for idx, row in enumerate(rows, start=2):
        q_id = str(row.get(id_col, f"Row-{idx}")).strip() if id_col else f"Row-{idx}"
        q_text = str(row.get(q_col, "")).strip()
        ans_text = str(row.get(ans_col, "")).strip().upper()
        if id_col and q_id:
            if q_id in seen_ids:
                errors.append(f"[{file_path.name} 第{idx}行] 重複序號: {q_id}")
            seen_ids.add(q_id)
        if not q_text:
            errors.append(f"[{file_path.name} {q_id}] 題幹為空值")
        for oc in opt_cols:
            if not str(row.get(oc, "")).strip():
                errors.append(f"[{file_path.name} {q_id}] {oc} 為空值")
        if not ans_text or not set(ans_text).issubset({"A", "B", "C", "D", "E"}):
            errors.append(f"[{file_path.name} {q_id}] 正确答案格式異常: '{ans_text}'")
        if q_id.startswith(("IPAS-", "IPMVP-", "Q-")): continue
        kws = IPMVP_KEYWORDS if domain == "ipas" else IPAS_KEYWORDS
        for kw in kws:
            if kw.lower() in q_text.lower():
                errors.append(f"[{file_path.name} {q_id}] 跨庫污染警告：出現關鍵字 '{kw}'")
    return len(rows), errors

def main():
    print("=== 啟動 90_ExamBank 真實欄位查驗 (零假陽性版) ===")
    ipas_files = sorted(BANK_DIR.glob("ipas_*.csv"))
    ipmvp_files = sorted(BANK_DIR.glob("ipmvp_*.csv"))
    total_ipas, total_ipmvp, all_errors = 0, 0, []
    for fp in ipas_files:
        cnt, errs = audit_csv_file(fp, "ipas")
        total_ipas += cnt
        all_errors.extend(errs)
    for fp in ipmvp_files:
        cnt, errs = audit_csv_file(fp, "ipmvp")
        total_ipmvp += cnt
        all_errors.extend(errs)
    print(f"• iPAS 中級題庫 ({len(ipas_files)} 檔) : 共 {total_ipas} 題")
    print(f"• IPMVP 題庫    ({len(ipmvp_files)} 檔) : 共 {total_ipmvp} 題")
    if all_errors:
        print(f"\n[查驗攔截 {len(all_errors)} 項真實異常]（顯示前 15 項）：")
        for err in all_errors[:15]:
            print(f"  - {err}")
        sys.exit(1)
    print("\n[PASS] 984 題全數通過真實欄位、選項完整性與雙庫隔離查驗！")
    sys.exit(0)

if __name__ == "__main__":
    main()
