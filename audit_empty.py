import os
import re
import json

ROOT = os.path.dirname(os.path.abspath(__file__))
IGNORE = {".git", "node_modules", "__pycache__", ".venv", "dist", "build"}

def audit_project():
    empty_json_fields = []
    empty_js_funcs = []
    data_units = set()
    html_referenced_units = set()

    for root, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in IGNORE]
        for fname in files:
            fpath = os.path.join(root, fname)
            rel = os.path.relpath(fpath, ROOT)
            ext = os.path.splitext(fname)[1].lower()

            if ext == ".json":
                try:
                    with open(fpath, "r", encoding="utf-8") as f:
                        data = json.load(f)
                    items = data if isinstance(data, list) else (data.get("questions") or data.get("items") or [])
                    if isinstance(items, list):
                        for idx, item in enumerate(items):
                            if isinstance(item, dict):
                                u = item.get("unit") or item.get("category") or item.get("topic")
                                if u:
                                    data_units.add(str(u).strip())
                                for k, v in item.items():
                                    if v is None or (isinstance(v, str) and v.strip() == ""):
                                        empty_json_fields.append(f"{rel} 第 {idx+1} 筆欄位 [{k}] 為空")
                except Exception as e:
                    print(f"[JSON解析失敗] {rel}: {e}")

            elif ext in (".html", ".js", ".jsx", ".tsx"):
                with open(fpath, "r", encoding="utf-8", errors="replace") as f:
                    code = f.read()

                # 抓出前端寫死的單元/主題代碼 (如 L1_Core, L4_Special)
                for m in re.findall(r"\bL[1-4]_[A-Za-z0-9_]+\b", code):
                    html_referenced_units.add(m)

                # 抓出空函數體或直接空回傳的 JS 函數
                for m in re.finditer(r"function\s+([a-zA-Z0-9_]+)\s*\([^)]*\)\s*\{\s*(return\s*(?:null|undefined|\[\]|\{\}|['\"]{2})?\s*;?)?\s*\}", code):
                    empty_js_funcs.append(f"{rel} -> 疑似空函數/空回傳: {m.group(1)}()")

    print("=== 1. 前端按鈕主題代碼 vs 資料庫實際存在單元 ===")
    missing_in_db = sorted(html_referenced_units - data_units)
    print(f"資料庫實際有資料的單元：{sorted(data_units)}")
    print(f"前端有寫但資料庫【完全無資料 (0筆)】的單元：{missing_in_db}\n")

    print(f"=== 2. 資料庫空欄位統計 (共 {len(empty_json_fields)} 處) ===")
    for msg in empty_json_fields[:15]:
        print(" -", msg)
    if len(empty_json_fields) > 15:
        print(f" ...其餘 {len(empty_json_fields)-15} 處已省略\n")

    print(f"\n=== 3. 程式碼空函數 / 空回傳偵測 (共 {len(empty_js_funcs)} 處) ===")
    for msg in empty_js_funcs:
        print(" -", msg)

if __name__ == "__main__":
    audit_project()
