import os, json, datetime, urllib.request

SOURCES = [
    ("iPAS 淨零官網", "https://ipas.org.tw"),
    ("環境部氣候變遷署", "https://cca.gov.tw"),
    ("經濟部能源署", "https://moeaea.gov.tw"),
    ("台灣綠色生產力基金會", "https://tgpf.org.tw"),
    ("台灣永續能源研究基金會", "https://taise.org.tw"),
    ("EVO IPMVP", "https://evo-world.org")
]
KEYWORDS = ["淨零", "碳費", "盤查", "14064", "14067", "IPMVP", "能源管理", "簡章", "報名", "修正"]

data_dir = os.path.join(os.path.dirname(__file__), "..", "data")
os.makedirs(data_dir, exist_ok=True)
out_file = os.path.join(data_dir, "official_notices.json")
existing = json.load(open(out_file, encoding="utf-8")) if os.path.isfile(out_file) else {"updated_at": "", "notices": [], "errors": []}

now_str = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
new_items, errors = [], []

for name, url in SOURCES:
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        html = urllib.request.urlopen(req, timeout=10).read().decode("utf-8", errors="ignore")
        matched = [kw for kw in KEYWORDS if kw in html]
        if matched:
            new_items.append({"source": name, "url": url, "matched_keywords": matched, "checked_at": now_str})
    except Exception as e:
        errors.append({"source": name, "url": url, "error": str(e)})

if new_items:
    existing["updated_at"] = now_str
    existing["notices"] = (new_items + existing.get("notices", []))[:50]
existing["errors"] = errors
json.dump(existing, open(out_file, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print(f"✅ 官網篩選完成（命中 {len(new_items)} 筆，異常 {len(errors)} 筆，時間：{now_str}）")
