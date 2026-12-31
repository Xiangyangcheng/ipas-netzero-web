#!/usr/bin/env python3
# -*- coding: utf-8 -*-
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

MOVE_MAP = {
    "00_每日永續減碳情報": "00_Inbox/每日永續減碳情報",
    "01_科目一：節能減碳技術實務": "10_iPAS_NetZero/科目一_節能減碳技術實務",
    "考科一：節能減碳技術實務": "10_iPAS_NetZero/科目一_節能減碳技術實務",
    "02_科目二：碳管理制度實務": "10_iPAS_NetZero/科目二_碳管理制度實務",
    "考科二：碳管理制度實務": "10_iPAS_NetZero/科目二_碳管理制度實務",
    "03_ISO14064_溫室氣體盤查": "10_iPAS_NetZero/ISO14064_溫室氣體盤查",
    "04_ISO14067_產品碳足跡與CBAM": "10_iPAS_NetZero/ISO14067_產品碳足跡與CBAM",
    "05_台灣碳費_氣候法與減量額度": "10_iPAS_NetZero/台灣碳費_氣候法與減量額度",
    "06_iPAS_淨零碳規劃與財務評估": "10_iPAS_NetZero/iPAS_淨零碳規劃與財務評估",
    "07_綜合問答與其他": "10_iPAS_NetZero/綜合問答與其他",
    "GHG Protocol": "10_iPAS_NetZero/GHG_Protocol",
    "IFRS 永續揭露準則": "10_iPAS_NetZero/IFRS_永續揭露準則",
    "SBTi科學基礎減量目標倡議": "10_iPAS_NetZero/SBTi科學基礎減量目標倡議",
    "01_IPMVP_節能績效量測驗證": "20_IPMVP_Energy/IPMVP_節能績效量測驗證",
    "02_ISO50001_能源管理與工程": "20_IPMVP_Energy/ISO50001_能源管理與工程",
    "03_證照檢定：IPMVP初級能力鑑定": "20_IPMVP_Energy/IPMVP初級能力鑑定",
    "03_Mock_Exams": "90_ExamBank/_legacy_archives/03_Mock_Exams",
    "2-Exam-Question-Banks": "90_ExamBank/_legacy_archives/2-Exam-Question-Banks",
}

def safe_git_move(src: Path, dst: Path):
    if not dst.exists():
        dst.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(["git", "mv", str(src), str(dst)], cwd=ROOT, check=True)
    else:
        for item in list(src.iterdir()):
            target_item = dst / item.name
            if not target_item.exists():
                subprocess.run(["git", "mv", str(item), str(target_item)], cwd=ROOT, check=True)
        if not any(src.iterdir()):
            src.rmdir()

def main():
    dry_run = "--execute" not in sys.argv
    print(f"=== 目錄安全整併 ({'預覽模式' if dry_run else '正式執行模式'}) ===")
    moved = 0
    for src_rel, dst_rel in MOVE_MAP.items():
        src, dst = ROOT / src_rel, ROOT / dst_rel
        if src.exists() and src.is_dir():
            print(f"  [整併] {src_rel}  --->  {dst_rel}")
            if not dry_run:
                safe_git_move(src, dst)
            moved += 1
    print(f"✓ 共處理 {moved} 個目錄")

if __name__ == "__main__":
    main()
