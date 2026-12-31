# -*- coding: utf-8 -*-
"""
create_folders.py — 依指南建立 iPAS（20 個三階）＋ IPMVP（9 個三階）資料夾樹
只建立不存在的資料夾，不動任何既有檔案；可重複執行。

預演：python create_folders.py --vault "你的Vault路徑"
建立：python create_folders.py --vault "你的Vault路徑" --apply
"""
import argparse
from pathlib import Path

TREE = {
    "01_科目一：節能減碳技術實務": {
        "1-1_組織節能減碳策略": [
            "1-1-1_減碳節能目標設定與路徑規劃",
            "1-1-2_碳排熱點辨識與能源盤查資料解析",
            "1-1-3_財務決策模型與風險評估",
        ],
        "1-2_節能技術應用與能源管理": [
            "1-2-1_公用設施節能技術選用分析",
            "1-2-2_節能技術投資效益與回收期評估",
            "1-2-3_ESCO應用實務",
            "1-2-4_ISO50001能源管理系統導入與運用",
            "1-2-5_節能相關前瞻技術",
        ],
        "1-3_再生能源與綠電導入": [
            "1-3-1_再生能源種類及優缺點比較",
            "1-3-2_國內再生能源導入及效益評估",
            "1-3-3_綠電採購模式與制度",
        ],
    },
    "02_科目二：碳管理制度實務": {
        "2-1_碳規範實務與揭露準則應用": [
            "2-1-1_國內氣候相關政策與減碳法規之應用",
            "2-1-2_國際揭露制度架構理解與實務應用",
            "2-1-3_減碳相關倡議與準則實務接軌",
        ],
        "2-2_組織自願減量實務": [
            "2-2-1_國內外自願減量專案與抵換制度",
            "2-2-2_碳移除與負碳技術",
            "2-2-3_碳抵換與碳資源交易",
            "2-2-4_內部碳定價與碳資產管理",
        ],
        "2-3_永續供應鏈管理": [
            "2-3-1_範疇三碳排放數據盤查與估算實務",
            "2-3-2_供應鏈減碳風險評估與管理機制",
        ],
    },
    "03_證照檢定：IPMVP初級能力鑑定": {
        "3-1_科目一：IPMVP方法論概述": [
            "3-1-1_ESCO及節能績效保證合約與架構",
            "3-1-2_IPMVP基本概念與四個MV選項",
            "3-1-3_IPMVP標準與規範解析",
            "3-1-4_量測與驗證方法選擇與應用準則",
        ],
        "3-2_科目二：量測與驗證方法概論": [
            "3-2-1_統計相關知識與儀器量測概論",
            "3-2-2_系統能量消耗關鍵因子辨識",
            "3-2-3_能源基線EnB與能源績效指標EnPI建立與管理",
            "3-2-4_設備系統節能績效評估",
            "3-2-5_數據管理品質控制與MV報告撰寫規範",
        ],
    },
}

ap = argparse.ArgumentParser()
ap.add_argument("--vault", required=True)
ap.add_argument("--apply", action="store_true")
a = ap.parse_args()
vault = Path(a.vault)
if not vault.is_dir():
    raise SystemExit(f"找不到 Vault：{vault}")

new = 0
for l1, l2s in TREE.items():
    for l2, l3s in l2s.items():
        for l3 in l3s:
            d = vault / l1 / l2 / l3
            if d.exists():
                continue
            new += 1
            print(("建立 " if a.apply else "將建立 ") + str(d.relative_to(vault)))
            if a.apply:
                d.mkdir(parents=True, exist_ok=True)
print(f"\n{'已建立' if a.apply else '預計建立'} {new} 個三階資料夾（共 29 個，已存在者略過）")
