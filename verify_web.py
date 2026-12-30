#!/usr/path/env python
import os
import json
import sys

def verify_site():
    root_dir = os.path.dirname(os.path.abspath(__file__))
    errors = []
    warnings = []
    checked_files = 0

    print("=== IPAS NetZero Web 全站自動化驗證工具 ===")

    # 1. 檢查核心 HTML 檔案
    core_htmls = [
        "index.html",
        "ipmvp/index.html",
        "ipmvp/calculator.html",
        "ipmvp/baseline_verifier.html",
        "ipmvp/formula-lab.html",
        "ipmvp/glossary.html",
        "ipmvp/ipas_30day_sprint.html",
        "ipmvp/ipas_new_topics_cheatsheet.html",
        "ipmvp/iso50001_energy_review.html",
        "ipmvp/utilities_onepage_cheat_sheet.html",
        "ipmvp/utilities_onepage_review.html",
        "ipmvp/five_utilities_mv.html"
    ]

    for html_path in core_htmls:
        full_path = os.path.join(root_dir, html_path)
        checked_files += 1
        if not os.path.exists(full_path):
            errors.append(f"缺少核心 HTML 檔案: {html_path}")
        else:
            with open(full_path, "r", encoding="utf-8", errors="ignore") as f:
                content = f.read()
                if "<html" not in content.lower():
                    warnings.append(f"HTML 檔案缺少 <html> 標籤結構: {html_path}")

    # 2. 檢查 JSON 資料檔與語法
    json_files = []
    for dirpath, _, filenames in os.walk(root_dir):
        if ".git" in dirpath:
            continue
        for file in filenames:
            if file.endswith(".json"):
                json_files.append(os.path.relpath(os.path.join(dirpath, file), root_dir))

    for jpath in json_files:
        full_path = os.path.join(root_dir, jpath)
        checked_files += 1
        try:
            with open(full_path, "r", encoding="utf-8") as f:
                json.load(f)
        except Exception as e:
            errors.append(f"JSON 語法錯誤或解析失敗 ({jpath}): {e}")

    # 3. 檢查資料 JS 檔與樣式檔
    essential_assets = [
        "css/app.min.css",
        "data/manifest.js",
        "ipmvp/data/ipmvp_bundle.js"
    ]
    for asset in essential_assets:
        full_path = os.path.join(root_dir, asset)
        checked_files += 1
        if not os.path.exists(full_path):
            errors.append(f"缺少必要資源檔案: {asset}")

    print(f"總共檢查檔案數: {checked_files}")
    if warnings:
        print("\n[警告] 共發現以下警告:")
        for w in warnings:
            print(f" - {w}")

    if errors:
        print("\n[錯誤] 驗證失敗，發現以下錯誤:")
        for err in errors:
            print(f" - {err}")
        sys.exit(1)
    else:
        print("\n[成功] 全站驗證全部通過！")
        sys.exit(0)

if __name__ == "__main__":
    verify_site()
