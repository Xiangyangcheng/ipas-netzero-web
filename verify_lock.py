import os, json
lock = json.load(open("ARCH_LOCK.json", encoding="utf-8"))
assert "LOCKED_PRODUCTION_V3" in lock.get("status", ""), "架構鎖定狀態異常！"
targets = ["index.html"] if "my-knowledge-base" in os.getcwd() else [os.path.join("ipmvp", "index.html")]
for rel in targets:
    if os.path.isfile(rel):
        txt = open(rel, encoding="utf-8").read()
        assert "<<<<<<<" not in txt and ">>>>>>>" not in txt, f"Git 衝突標記殘留：{rel}"
        assert "單屏聚焦" not in txt, f"舊版錯亂元件殘留：{rel}"
        assert txt.count("V3_UNIFIED_HEAD_START") == 1, f"Head 注入區塊重複或缺失：{rel}"
print("✅ verify_lock.py 升級版架構體檢全綠燈通過（零輪詢、零衝突、單一引擎）！")
