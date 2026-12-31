# -*- coding: utf-8 -*-
"""
move_notes.py  —  3-2 自動搬遷歸檔（方案 B：以資料夾位置代表狀態）

規則：
  1. 只處理「未分類」資料夾第一層的 .md（不含 README.md）。
  2. 只依「檔名」與 frontmatter 的 title 比對關鍵字；只讀檔案前 4KB。
  3. 只搬移檔案，絕不修改內文與屬性。
  4. 單批上限 20 篇（硬上限，無法調高）。
  5. 預設為預演（dry-run）；加 --apply --confirm-backup 才會真的搬。
  6. 無法判定、多重符合、目標資料夾不存在、同名檔案已存在 → 一律留在「未分類」。
  7. 每次執行寫入 scripts\\logs\\ 日誌（UTF-8 with BOM，Excel 可直接開）。

用法（PowerShell）：
  python move_notes.py --vault "C:\\Users\\你的帳號\\Downloads\\my-knowledge-base\\my-knowledge-base"
  python move_notes.py --vault "..." --apply --confirm-backup
"""
import argparse
import csv
import re
import shutil
import sys
from datetime import datetime
from pathlib import Path

SOURCE_FOLDER = "未分類"
HARD_LIMIT = 20
SKIP_DIRS = {".obsidian", ".git", ".claude", "raw", "附件", "scripts", "範本", SOURCE_FOLDER}

# ---------------------------------------------------------------
# 規則表：目標資料夾（代碼或完整資料夾名） -> 關鍵字（不分大小寫）
# 目標以「資料夾名稱 == 目標」或「資料夾名稱以 目標_ 開頭」解析。
# 比對方式：取「最長命中關鍵字」最高者；平手或多重符合 → 留待人工。
# ---------------------------------------------------------------
RULES = {
    # ---- iPAS 科目一 ----
    "1-1-1": ["減碳目標", "目標設定", "路徑規劃", "淨零路徑", "減碳路徑"],
    "1-1-2": ["碳排熱點", "熱點辨識", "能源盤查", "盤查資料", "排放源", "14064"],
    "1-1-3": ["財務決策", "財務模型", "NPV", "IRR", "內部報酬", "風險評估"],
    "1-2-1": ["空壓機", "冰水機", "熱泵", "馬達", "公用設施", "空調", "變頻", "泵浦"],
    "1-2-2": ["回收期", "投資效益", "節能效益", "投資回收"],
    "1-2-3": ["ESCO"],
    "1-2-4": ["ISO 50001", "ISO50001", "50001", "能源管理系統", "EnMS"],
    "1-2-5": ["氫能", "儲能", "智慧能源", "前瞻技術"],
    "1-3-1": ["再生能源", "太陽能", "風力", "光電", "地熱"],
    "1-3-2": ["國內再生能源", "躉購", "再生能源發展條例", "能源轉型"],
    "1-3-3": ["綠電", "T-REC", "CPPA", "自發自用", "轉供"],
    # ---- iPAS 科目二 ----
    "2-1-1": ["氣候變遷因應法", "碳費", "子法", "溫減法", "溫室氣體減量", "淨零碳排", "2050", "關鍵戰略", "淨零政策"],
    "2-1-2": ["IFRS", "GRI", "SASB", "ISSB", "揭露", "CDP", "碳揭露", "氣候組織"],
    "2-1-3": ["SBTi", "TCFD", "TNFD", "倡議", "RE100"],
    "2-2-1": ["自願減量", "抵換專案", "減量專案", "碳中和", "14068"],
    "2-2-2": ["碳移除", "碳匯", "CCUS", "負碳", "碳封存"],
    "2-2-3": ["碳抵換", "碳交易", "碳權", "碳資源"],
    "2-2-4": ["內部碳定價", "碳定價", "碳資產"],
    "2-3-1": ["範疇三", "範疇3", "Scope3", "Scope 3", "CBAM", "供應鏈"],
    "2-3-2": ["供應鏈風險", "供應鏈減碳", "供應商管理"],
    # ---- IPMVP ----
    "3-1-1": ["節能績效保證", "績效保證", "EPC"],
    "3-1-2": ["Option A", "Option B", "Option C", "Option D", "全設施", "隔離"],
    "3-1-3": ["IPMVP標準", "IPMVP 標準", "IPMVP規範", "EVO"],
    "3-1-4": ["量測與驗證方法", "M&V計畫", "M&V 計畫", "方法選擇"],
    "3-2-1": ["迴歸分析", "變異數", "精度", "儀器校正", "統計"],
    "3-2-2": ["關鍵因子", "影響因子", "獨立變數"],
    "3-2-3": ["EnB", "EnPI", "基期調整", "常態化", "能源基線", "基線"],
    "3-2-4": ["冰水主機COP", "比功率", "馬達效率", "COP"],
    "3-2-5": ["數據品質", "品質控制", "MV報告", "M&V報告"],
    # ---- 自訂規則（若你的資料夾不是編號制，可在此加，例如）----
    # "考科一": ["節能", "能源"],
}


def build_folder_index(vault: Path):
    """回傳 {資料夾名: 路徑}，略過系統與排除資料夾。"""
    index = {}
    for p in vault.rglob("*"):
        if not p.is_dir():
            continue
        if any(part in SKIP_DIRS for part in p.relative_to(vault).parts):
            continue
        index[p.name] = p
    return index


def resolve_target(target: str, index: dict):
    if target in index:
        return index[target]
    for name, path in index.items():
        if name.startswith(target + "_") or name.startswith(target + "-"):
            return path
    return None


def read_title(md: Path) -> str:
    """只讀前 4KB，取 frontmatter 的 title（失敗則回傳空字串）。"""
    try:
        with md.open("r", encoding="utf-8", errors="replace") as f:
            head = f.read(4096)
        if head.startswith("---"):
            m = re.search(r"^title:\s*(.+)$", head, re.MULTILINE)
            if m:
                return m.group(1).strip().strip('"').strip("'")
    except Exception:
        pass
    return ""


def classify(text: str):
    """回傳 (狀態, 目標, 命中關鍵字)。狀態：ok / none / multi"""
    low = text.lower()
    scores = {}
    for target, kws in RULES.items():
        hit = [k for k in kws if k.lower() in low]
        if hit:
            scores[target] = (max(len(k) for k in hit), hit)
    if not scores:
        return "none", None, []
    best = max(v[0] for v in scores.values())
    tops = [t for t, v in scores.items() if v[0] == best]
    if len(tops) > 1:
        return "multi", tops, []
    return "ok", tops[0], scores[tops[0]][1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--vault", required=True)
    ap.add_argument("--limit", type=int, default=HARD_LIMIT)
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--confirm-backup", action="store_true")
    args = ap.parse_args()

    vault = Path(args.vault)
    src = vault / SOURCE_FOLDER
    if not src.is_dir():
        sys.exit(f"找不到來源資料夾：{src}")
    if args.apply and not args.confirm_backup:
        sys.exit("請先備份整個 Vault，備份完成後加上 --confirm-backup 再執行。")

    limit = min(args.limit, HARD_LIMIT)
    index = build_folder_index(vault)
    files = sorted(p for p in src.glob("*.md") if p.name.lower() != "readme.md")
    batch, rest = files[:limit], files[limit:]

    mode = "【實際搬遷】" if args.apply else "【預演 dry-run，不會搬任何檔案】"
    print(f"{mode}  未分類共 {len(files)} 篇，本批處理 {len(batch)} 篇\n")

    rows, moved = [], 0
    for md in batch:
        title = read_title(md)
        status, target, hits = classify(f"{md.stem} {title}")
        action, dest_str, note = "保留", "", ""
        try:
            if status == "none":
                note = "無關鍵字符合，留待人工"
            elif status == "multi":
                note = "多重符合：" + "、".join(target) + "，留待人工"
            else:
                dest_dir = resolve_target(target, index)
                if dest_dir is None:
                    note = f"目標資料夾 {target} 不存在，請先建立"
                elif (dest_dir / md.name).exists():
                    note = "目標已有同名檔案，未覆蓋"
                else:
                    dest_str = str(dest_dir.relative_to(vault))
                    note = "關鍵字：" + "、".join(hits)
                    if args.apply:
                        shutil.move(str(md), str(dest_dir / md.name))
                        moved += 1
                        action = "已搬遷"
                    else:
                        action = "預計搬遷"
        except Exception as e:  # 單檔失敗不中斷整批
            action, note = "錯誤", f"{type(e).__name__}: {e}"
        rows.append([md.name, action, dest_str, note])
        print(f"[{action}] {md.name}\n        → {dest_str or '（留在未分類）'}  {note}")

    log_dir = vault / "scripts" / "logs"
    log_dir.mkdir(parents=True, exist_ok=True)
    log = log_dir / f"move_log_{datetime.now():%Y%m%d_%H%M%S}{'' if args.apply else '_dryrun'}.csv"
    with log.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["檔名", "動作", "目標資料夾", "備註"])
        w.writerows(rows)

    print(f"\n完成：{'已搬 ' + str(moved) if args.apply else '預計搬 ' + str(sum(r[1]=='預計搬遷' for r in rows))} 篇；"
          f"留在未分類 {len(batch) - (moved if args.apply else sum(r[1]=='預計搬遷' for r in rows))} 篇；"
          f"本批未處理 {len(rest)} 篇")
    print(f"日誌：{log}")


if __name__ == "__main__":
    main()
