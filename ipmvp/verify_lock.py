#!/usr/bin/env python3
"""
verify_lock.py — IPMVP 平台 v3.0 架構鎖定與防禦守門員
嚴格檢查五大紅線：
1. 零 Git 衝突標記
2. 零 UTF-8 BOM / 亂碼與零 JS 語法錯誤
3. 題庫數量大於 0 且符合鎖定基準（CSV 822 列 / 有效 >= 800 題）
4. 搜尋／API 橫條保持零佔位隱藏且無重複主題按鈕
5. 無外部 404 HTML 跳轉連結
"""
import csv
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def main() -> int:
    lock = json.loads((ROOT / "ARCH_LOCK.json").read_text(encoding="utf-8"))
    assert lock.get("status") == "LOCKED_PRODUCTION_V3", "ARCH_LOCK status mismatch"

    target_files = [
        ROOT / "index.html",
        ROOT / "data" / "ipmvp_study_guides.js",
        ROOT / "js" / "ipmvp_quiz_engine.js",
        ROOT / "data" / "ipmvp_bundle.js",
    ]

    # 1 & 2. Conflicts, BOM, garbled chars, JS syntax
    for p in target_files:
        raw = p.read_bytes()
        assert not raw.startswith(b"\xef\xbb\xbf"), f"BOM found in {p.name}"
        txt = raw.decode("utf-8")
        assert "\ufffd" not in txt, f"Garbled U+FFFD found in {p.name}"
        assert not re.search(r"^(<<<<<<<|=======|>>>>>>>)", txt, re.M), f"Git conflict marker in {p.name}"

    for js_file in [ROOT / "data" / "ipmvp_study_guides.js", ROOT / "js" / "ipmvp_quiz_engine.js"]:
        res = subprocess.run(["node", "-c", str(js_file)], capture_output=True, text=True)
        assert res.returncode == 0, f"JS syntax error in {js_file.name}: {res.stderr}"

    # Check inline script in index.html
    idx_txt = (ROOT / "index.html").read_text(encoding="utf-8")
    inline_scripts = re.findall(r"<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)</script>", idx_txt, re.I)
    assert inline_scripts, "No inline script found in index.html"
    for i, body in enumerate(inline_scripts):
        res = subprocess.run(["node", "-e", "new (require('vm').Script)(process.argv[1])", body], capture_output=True, text=True)
        assert res.returncode == 0, f"Inline script #{i} syntax error: {res.stderr}"

    # 3. Question bank baseline
    with open(ROOT / "ipmvp_bank_20col.csv", encoding="utf-8-sig", newline="") as f:
        rows = list(csv.reader(f))
    data_rows = rows[1:]
    assert len(data_rows) >= lock["csvRows"], f"CSV rows {len(data_rows)} < {lock['csvRows']}"
    ids = [r[0] for r in data_rows]
    assert len(ids) == len(set(ids)), "Duplicate question IDs in CSV"

    # 4. Layout lock: hidden search bar, gear button, no redundant topic notebook buttons, global shield
    assert 'display:none !important; height:0 !important' in idx_txt, "Search bar zero-footprint rule missing"
    assert 'id="toolsGearBtn"' in idx_txt, "Gear icon missing"
    assert 'window.onerror' in idx_txt and 'unhandledrejection' in idx_txt, "Global error shield missing"
    assert 'overflow-x: hidden' in idx_txt, "overflow-x: hidden rule missing"
    sg_txt = (ROOT / "data" / "ipmvp_study_guides.js").read_text(encoding="utf-8")
    assert "串接 Gemini Notebook" not in sg_txt, "Redundant Notebook button regressed in ipmvp_study_guides.js"

    # 5. No external .html links (404 prevention)
    for m in re.finditer(r'(?:href|src)=["\']([^"\'#?]+)["\']', idx_txt):
        val = m.group(1)
        if val.startswith(("http://", "https://", "data:", "mailto:", "javascript:")):
            continue
        assert (not val.endswith(".html")) or val == "blueprint_deck.html", f"Forbidden external HTML link: {val}"
        assert (ROOT / val).exists(), f"Missing local asset: {val}"

    print(f"[LOCK VERIFIED] IPMVP v3.0 ({lock['status']}): CSV={len(data_rows)} rows, 0 conflicts, 0 errors.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
