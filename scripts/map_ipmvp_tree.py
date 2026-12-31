#!/usr/bin/env python3
"""
scripts/map_ipmvp_tree.py
自動將 ipmvp/ipmvp_bank_20col.csv（694 題、20 欄位）依題目關鍵字與法規依據，
標準化映射為三階樹狀 7 大內容節點代碼（L1_Core / L1_Term / L2_Case / L2_Sys / L2_Sprint / L3_Math / L3_Base），
保留原始單元名稱於「備註」欄位，並同步產出 ipmvp_mindmap_tree.json 與 ipmvp_bundle.js。
"""
import csv
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT / "ipmvp" / "ipmvp_bank_20col.csv"
GLOSSARY_PATH = ROOT / "ipmvp" / "data" / "ipmvp_glossary_full.json"
CONFUSED_PATH = ROOT / "ipmvp" / "data" / "ipmvp_confused_pairs.json"
KNOWLEDGE_PATH = ROOT / "ipmvp" / "data" / "ipmvp_knowledge.json"
QUESTIONS_JSON_PATH = ROOT / "ipmvp" / "data" / "ipmvp_questions.json"
TREE_JSON_PATH = ROOT / "ipmvp" / "data" / "ipmvp_mindmap_tree.json"
BUNDLE_JS_PATH = ROOT / "ipmvp" / "data" / "ipmvp_bundle.js"

VALID_NODES = {"L1_Core", "L1_Term", "L2_Case", "L2_Sys", "L2_Sprint", "L3_Math", "L3_Base"}

NODE_META = {
    "L1_Core": "九大課程與六大主題圖解",
    "L1_Term": "專有名詞深度百科（70 詞條）",
    "L2_Case": "學科暖身與六步驟實務案例",
    "L2_Sys": "五大公用系統與能源審查 SOP",
    "L2_Sprint": "30 天衝刺計畫與平板一頁總複習",
    "L3_Math": "九大互動公式與財務實驗室",
    "L3_Base": "基準線檢定計算機",
}


def extract_orig_unit(row):
    unit = (row.get("單元") or "").strip()
    note = (row.get("備註") or "").strip()
    if unit not in VALID_NODES:
        return unit
    m = re.search(r"原單元：([^｜|\n]+)", note)
    return m.group(1).strip() if m else unit


def classify_node(row, orig_unit):
    q = (row.get("題目") or "").lower()
    law = (row.get("法規依據") or "").lower()
    qtype = (row.get("題型") or "").lower()
    ou = orig_unit.lower()
    # Combine primary search corpus (question + orig_unit + law)
    blob = f"{q} {ou} {law}"

    # 1. L3_Base：迴歸、CV(RMSE)、NMBE、R2、決定係數、t值、t-stat、基準線檢定
    if any(k in blob for k in (
        "cv(rmse)", "cvrmse", "nmbe", "ndbe", "r²", "r^2", "r2", "決定係數", "判定係數",
        "t-stat", "t值", "t 統計量", "t統計量", "迴歸", "基準線檢定", "基準線驗證",
        "殘差", "durbin", "dw 統計", "變動點", "3p", "5p", "vbdd", "自相關", "f 統計量",
        "f統計量", "significance f", "共線性", "n' 修正", "有效樣本數"
    )):
        return "L3_Base"

    # 2. L2_Sys：冰水主機、冰水重設、空壓機、鍋爐、照明、變頻、泵浦、公用系統、SOP
    if any(k in blob for k in (
        "冰水主機", "冰水重設", "冰水出水", "冷卻水塔", "空壓機", "壓縮空氣", "鍋爐", "蒸汽", "蒸氣",
        "照明", "照度", "變頻", "泵浦", "水泵", "風機", "相似定律", "公用系統", "能源審查",
        "sop", "冷氣", "空調", "馬達", "變壓器", "功率因數", "冷凍能力", "kw/rt", "cop", "vfd", "vpf"
    )):
        return "L2_Sys"

    # 3. L2_Case：14項、計畫書、ESCO、契約、能源審計、六步驟、簽署
    if any(k in blob for k in (
        "14項", "14 項", "十四項", "計畫書", "m&v 計畫", "m&v計畫", "esco", "espc",
        "契約", "能源審計", "六步驟", "簽署", "依從性", "儀表校準", "nist", "校準", "運轉驗證",
        "施工前", "驗收"
    )):
        return "L2_Case"

    # 4. L3_Math：計算、取樣數、不確定度、信賴區間、回收期、NPV、IRR、節能量公式
    if any(k in blob for k in (
        "取樣數", "樣本數", "fpc", "不確定度", "不確定性", "信賴區間", "信賴水準", "fsu", "srss", "rss",
        "回收期", "npv", "irr", "淨現值", "內部報酬率", "節能量公式", "排碳係數", "範疇二", "範疇三",
        "儲能", "sbti", "ccus", "削峰填谷"
    )) or ("計算" in qtype and not any(k in blob for k in ("反事實", "六大原則", "例行調整", "非例行調整"))):
        return "L3_Math"

    # 5. L1_Term：定義、詞條、名詞、互動效應、基準線定義、報告期定義
    if any(k in blob for k in (
        "定義", "詞條", "名詞", "互動效應", "交互效應", "基準線定義", "報告期定義",
        "易混淆", "規避能源使用", "標準化節能量", "靜態因子", "獨立變數", "enpi", "enb", "seu"
    )):
        return "L1_Term"

    # 6. L2_Sprint：陷阱、誤區、綜合比較、法規邊界、審查重點、深度節能、能源管理法、ESG
    if any(k in blob for k in (
        "陷阱", "誤區", "綜合比較", "法規邊界", "審查重點", "深度節能", "能源管理法",
        "114", "117", "800 瓩", "800kw", "800 kw", "esg", "永續報告", "漂綠", "查驗", "iso 50001", "iso50001", "cns 50010"
    )):
        return "L2_Sprint"

    # 7. L1_Core：反事實、六大原則、Option A/B/C/D、例行調整、非例行調整、邊界（及預設核心理論）
    if any(k in blob for k in (
        "反事實", "六大原則", "option a", "option b", "option c", "option d",
        "選項 a", "選項 b", "選項 c", "選項 d", "例行調整", "非例行調整", "非常態調整",
        "常態調整", "nra", "nre", "邊界", "量測邊界", "ipmvp"
    )):
        return "L1_Core"

    return "L1_Core"


def build_tree_json(counts, total_q, glossary_cnt):
    return {
        "schemaVersion": "2026.12.29-v2-tree-4x8",
        "root": {
            "id": "root",
            "title": "IPMVP × iPAS 淨零能源管理三階樹狀數據鏈",
            "subtitle": f"4 大主幹與 7 大內容節點 ＋ {total_q} 題雙模式弱點診斷",
            "totalQuestions": total_q,
            "totalGlossary": glossary_cnt,
            "totalTrunks": 4,
            "totalNodes": 8,
        },
        "trunks": [
            {
                "id": "T1",
                "code": "主幹一",
                "icon": "📘",
                "title": "核心理論圖解",
                "subtitle": "IPMVP 原則・邊界調整・70 詞條百科",
                "color": "#0EA5E9",
                "questionCount": counts["L1_Core"] + counts["L1_Term"],
                "nodes": [
                    {
                        "id": "L1_Core",
                        "code": "L1_Core",
                        "title": "九大課程與六大主題圖解",
                        "desc": "反事實邏輯、準完保一相透、例行與非例行調整、Option A–D 決策樹、ASHRAE 14 紅線。",
                        "targetType": "tab",
                        "target": "tab-infographics",
                        "extHref": "",
                        "questionCount": counts["L1_Core"],
                    },
                    {
                        "id": "L1_Term",
                        "code": "L1_Term",
                        "title": "專有名詞深度百科（70 詞條）",
                        "desc": "70 筆全領域名詞與 8 大高頻易混淆對照表，支援站內分頁與獨立全頁切換。",
                        "targetType": "tab",
                        "target": "tab-glossary",
                        "extHref": "glossary.html",
                        "questionCount": counts["L1_Term"],
                    },
                ],
            },
            {
                "id": "T2",
                "code": "主幹二",
                "icon": "⚙️",
                "title": "工程實務衝刺",
                "subtitle": "ESCO 六步驟・五大公用系統・30 天衝刺",
                "color": "#10B981",
                "questionCount": counts["L2_Case"] + counts["L2_Sys"] + counts["L2_Sprint"],
                "nodes": [
                    {
                        "id": "L2_Case",
                        "code": "L2_Case",
                        "title": "學科暖身與六步驟實務案例",
                        "desc": "ESCO 流程、M&V 計畫書 14 項要素、現場儀表校準與跨廠案例實戰。",
                        "targetType": "tab",
                        "target": "tab-warmup",
                        "extHref": "",
                        "questionCount": counts["L2_Case"],
                    },
                    {
                        "id": "L2_Sys",
                        "code": "L2_Sys",
                        "title": "五大公用系統與能源審查 SOP",
                        "desc": "內嵌五大公用系統互動 SVG 圖解（冰水重設陷阱、空壓、鍋爐、照明動力、變頻泵浦）與 ISO 50001 審查。",
                        "targetType": "tab",
                        "target": "tab-sys",
                        "extHref": "five_utilities_mv.html",
                        "questionCount": counts["L2_Sys"],
                    },
                    {
                        "id": "L2_Sprint",
                        "code": "L2_Sprint",
                        "title": "30 天衝刺計畫與平板一頁總複習",
                        "desc": "整合 116 年度考前 30 天戰情室、平板一頁式總複習與深度節能法規陷阱。",
                        "targetType": "link",
                        "target": "ipas_30day_sprint.html",
                        "extHref": "utilities_onepage_review.html",
                        "questionCount": counts["L2_Sprint"],
                    },
                ],
            },
            {
                "id": "T3",
                "code": "主幹三",
                "icon": "🧮",
                "title": "公式互動實驗",
                "subtitle": "九大公式財務實驗室・基準線統計檢定",
                "color": "#8B5CF6",
                "questionCount": counts["L3_Math"] + counts["L3_Base"],
                "nodes": [
                    {
                        "id": "L3_Math",
                        "code": "L3_Math",
                        "title": "九大互動公式與財務實驗室",
                        "desc": "整併數學公式實驗室：節能量計算、取樣數 FPC、不確定度 RSS、NPV／IRR／回收期。",
                        "targetType": "tab",
                        "target": "tab-lab",
                        "extHref": "formula-lab.html",
                        "questionCount": counts["L3_Math"],
                    },
                    {
                        "id": "L3_Base",
                        "code": "L3_Base",
                        "title": "基準線檢定計算機",
                        "desc": "整併基準線驗證器：R²、CV(RMSE)、NMBE、t-stat 自動判定與 NRA 精算。",
                        "targetType": "link",
                        "target": "calculator.html",
                        "extHref": "baseline_verifier.html",
                        "questionCount": counts["L3_Base"],
                    },
                ],
            },
            {
                "id": "T4",
                "code": "主幹四",
                "icon": "🎯",
                "title": "題庫弱點診斷",
                "subtitle": f"{total_q} 題雙模式測驗・節點精準刷題・弱點雷達",
                "color": "#F59E0B",
                "questionCount": total_q,
                "nodes": [
                    {
                        "id": "L4_Exam",
                        "code": "L4_Exam",
                        "title": f"{total_q} 題雙模式測驗與錯題弱點雷達圖",
                        "desc": "支援練習模式／計時模考、七大三階節點精準篩選、ONE BY ONE 七段式詳解與弱點雷達診斷。",
                        "targetType": "tab",
                        "target": "tab-quiz",
                        "extHref": "",
                        "questionCount": total_q,
                    },
                ],
            },
        ],
    }


def main():
    with CSV_PATH.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        fieldnames = list(reader.fieldnames)
        rows = list(reader)

    assert len(fieldnames) == 20, f"Expected 20 columns, got {len(fieldnames)}"
    total_rows = len(rows)
    assert total_rows >= 694, f"Expected at least 694 rows, got {total_rows}"

    counts = Counter()
    frontend_questions = []

    for r in rows:
        orig_unit = extract_orig_unit(r)
        node = classify_node(r, orig_unit)
        counts[node] += 1

        # Preserve original unit in 備註 without duplicating
        note = (r.get("備註") or "").strip()
        if orig_unit and f"原單元：{orig_unit}" not in note:
            r["備註"] = f"{note}｜原單元：{orig_unit}" if note else f"原單元：{orig_unit}"
        r["單元"] = node

        frontend_questions.append({
            "id": r["ID"],
            "unit": node,
            "unitLabel": NODE_META[node],
            "origUnit": orig_unit,
            "diff": r["難度"],
            "q": r["題目"],
            "opts": [r["選項 A"], r["選項 B"], r["選項 C"], r["選項 D"]],
            "ans": r["正確答案"],
            "exp": r["解析"],
            "qtype": r["題型"],
        })

    # Write updated 20-col CSV back
    with CSV_PATH.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    assert sum(counts.values()) == total_rows, "Count sum mismatch!"
    for k in VALID_NODES:
        assert counts[k] > 0, f"Node {k} has 0 questions!"

    glossary_data = json.loads(GLOSSARY_PATH.read_text(encoding="utf-8"))
    confused_data = json.loads(CONFUSED_PATH.read_text(encoding="utf-8"))
    knowledge_data = json.loads(KNOWLEDGE_PATH.read_text(encoding="utf-8")) if KNOWLEDGE_PATH.exists() else {}
    glossary_items = glossary_data.get("terms", glossary_data) if isinstance(glossary_data, dict) else glossary_data

    QUESTIONS_JSON_PATH.write_text(json.dumps(frontend_questions, ensure_ascii=False), encoding="utf-8")
    tree_obj = build_tree_json(counts, total_rows, len(glossary_items))
    TREE_JSON_PATH.write_text(json.dumps(tree_obj, ensure_ascii=False, indent=2), encoding="utf-8")

    bundle_js = (
        f"/* Auto-generated by scripts/map_ipmvp_tree.py — {total_rows}Q 3-Tier Tree Data Chain */\n"
        "window.IPMVP_KNOWLEDGE = " + json.dumps(knowledge_data, ensure_ascii=False) + ";\n"
        "window.IPMVP_QUESTIONS = " + json.dumps(frontend_questions, ensure_ascii=False) + ";\n"
        "window.IPMVP_QUESTIONS_DATA = window.IPMVP_QUESTIONS;\n"
        "window.IPMVP_GLOSSARY = " + json.dumps(glossary_items, ensure_ascii=False) + ";\n"
        "window.IPMVP_GLOSSARY_FULL = " + json.dumps(glossary_data, ensure_ascii=False) + ";\n"
        "window.IPMVP_GLOSSARY_DATA = window.IPMVP_GLOSSARY_FULL;\n"
        "window.IPMVP_CONFUSED_PAIRS = " + json.dumps(confused_data, ensure_ascii=False) + ";\n"
        "window.IPMVP_MINDMAP_TREE = " + json.dumps(tree_obj, ensure_ascii=False) + ";\n"
    )
    BUNDLE_JS_PATH.write_text(bundle_js, encoding="utf-8")

    print(f"[OK] Updated ipmvp_bank_20col.csv ({total_rows} rows, 20 cols) + ipmvp_mindmap_tree.json + ipmvp_bundle.js")
    for k in ["L1_Core", "L1_Term", "L2_Case", "L2_Sys", "L2_Sprint", "L3_Math", "L3_Base"]:
        print(f"  {k:<10} ({NODE_META[k]}): {counts[k]} 題")
    print(f"  TOTAL: {sum(counts.values())} 題")


if __name__ == "__main__":
    main()
