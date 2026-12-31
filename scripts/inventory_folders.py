# -*- coding: utf-8 -*-
"""
inventory_folders.py — 盤點「舊主題資料夾」與「編號制資料夾」的對應（唯讀，不搬、不改任何檔案）

做的事：
  1. 列出 Vault 第一層資料夾，區分：編號制（01_／02_／03_ 開頭）、舊主題資料夾（如 考科一：、金管會、經濟部…）、略過（wiki、raw、附件、範本、scripts、copilot、隱藏資料夾）
  2. 對舊主題資料夾內的每篇筆記，用 move_notes.py 的關鍵字規則建議歸屬的編號制三階資料夾
  3. 輸出報告 CSV：scripts\\logs\\inventory_時間戳.csv（UTF-8 with BOM，Excel 可直接開）

用法（放在 scripts 資料夾，與 move_notes.py 同一處）：
  python inventory_folders.py --vault "C:\\Users\\xiang\\Downloads\\my-knowledge-base\\my-knowledge-base"
"""
import argparse, csv, os, sys
from collections import Counter
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from move_notes import RULES, classify, read_title, build_folder_index, resolve_target  # noqa: E402

SKIP_TOP = {"wiki", "raw", "附件", "範本", "scripts", "copilot", "copilot-conversations",
            "copilot-custom-prompts", "未分類",
            "gemini-scribe", "GeminiHelper", "textgenerator"}


def is_numbered(name: str) -> bool:
    return len(name) > 3 and name[:2].isdigit() and name[2] == "_"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--vault", required=True)
    a = ap.parse_args()
    vault = Path(a.vault)
    if not vault.is_dir():
        sys.exit(f"找不到 Vault：{vault}")

    tops = sorted(p for p in vault.iterdir() if p.is_dir() and not p.name.startswith("."))
    numbered = [p for p in tops if is_numbered(p.name)]
    skipped = [p for p in tops if p.name in SKIP_TOP]
    old = [p for p in tops if p not in numbered and p not in skipped]

    def count(p: Path):
        return sum(1 for r, d, fs in os.walk(p) for f in fs if f.lower().endswith(".md") and f.lower() != "readme.md")

    print("【編號制資料夾】")
    for p in numbered: print(f"  {p.name}：{count(p)} 篇")
    print("\n【舊主題資料夾】（本報告分析對象）")
    for p in old: print(f"  {p.name}：{count(p)} 篇")
    print("\n【略過】")
    for p in skipped: print(f"  {p.name}：{count(p)} 篇")

    index = build_folder_index(vault)
    rows, summary = [], {}
    for top in old:
        c = Counter()
        for root, dirs, files in os.walk(top):
            dirs[:] = [d for d in dirs if not d.startswith(".")]
            for fn in sorted(files):
                if not fn.lower().endswith(".md") or fn.lower() == "readme.md":
                    continue
                p = Path(root) / fn
                status, target, hits = classify(f"{p.stem} {read_title(p)}")
                dest = ""
                if status == "ok":
                    d = resolve_target(target, index)
                    dest = d.name if d else f"{target}（資料夾不存在）"
                    note = "、".join(hits)
                elif status == "multi":
                    dest, note = "", "多重符合：" + "、".join(target)
                else:
                    note = "無關鍵字符合"
                c[status] += 1
                rows.append([str(p.relative_to(vault)), top.name, status, dest, note])
        summary[top.name] = c

    print("\n【舊資料夾的歸屬建議摘要】（ok＝可自動建議；multi＝多重符合；none＝無符合）")
    for name, c in summary.items():
        total = sum(c.values())
        print(f"  {name}：共 {total} 篇｜ok {c['ok']}｜multi {c['multi']}｜none {c['none']}")

    logd = vault / "scripts" / "logs"; logd.mkdir(parents=True, exist_ok=True)
    out = logd / f"inventory_{datetime.now():%Y%m%d_%H%M%S}.csv"
    with out.open("w", encoding="utf-8-sig", newline="") as fh:
        w = csv.writer(fh); w.writerow(["筆記", "所在舊資料夾", "判定", "建議目標資料夾", "備註"]); w.writerows(rows)
    print(f"\n報告：{out}\n（唯讀盤點，未搬動或修改任何檔案）")


if __name__ == "__main__":
    main()
