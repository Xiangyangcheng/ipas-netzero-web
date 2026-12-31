# -*- coding: utf-8 -*-
"""
clean_concepts.py - 概念詞典自動清理、排重與格式修復腳本
功能：排除重複定義、修復冒號空格、檢查目標檔案存在性、產生清理報告與自動備份
"""
import os
import shutil
from datetime import datetime

# ==================== 1. 設定路徑 ====================
VAULT_DIR = r"C:\Users\xiang\Downloads\my-knowledge-base\my-knowledge-base"
SCRIPTS_DIR = os.path.join(VAULT_DIR, "scripts")
CONCEPTS_FILE = os.path.join(SCRIPTS_DIR, "concepts.txt")
BACKUP_DIR = os.path.join(SCRIPTS_DIR, "concepts_backup")
REPORT_FILE = os.path.join(SCRIPTS_DIR, "logs", f"clean_concepts_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.txt")

# 執行開關：False 為預覽模式，True 為正式寫入覆寫
APPLY_FIX = True

def collect_existing_notes(vault_dir):
    """收集 Vault 內所有實際存在的筆記檔名（不含副檔名）"""
    existing_notes = set()
    for root, dirs, files in os.walk(vault_dir):
        if ".obsidian" in root or ".trash" in root or "scripts" in root:
            continue
        for file in files:
            if file.endswith(".md"):
                note_name = os.path.splitext(file)[0]
                existing_notes.add(note_name)
    return existing_notes

def clean_and_repair_concepts():
    if not os.path.exists(CONCEPTS_FILE):
        print(f"[錯誤] 找不到概念詞典檔案：{CONCEPTS_FILE}")
        return

    os.makedirs(BACKUP_DIR, exist_ok=True)
    os.makedirs(os.path.dirname(REPORT_FILE), exist_ok=True)

    # 1. 建立原始檔時間戳備份
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_path = os.path.join(BACKUP_DIR, f"concepts_backup_{timestamp}.txt")
    shutil.copy2(CONCEPTS_FILE, backup_path)
    print(f"[安全備份] 原始檔案已備份至: {backup_path}")

    existing_notes = collect_existing_notes(VAULT_DIR)
    print(f"[索引掃描] 知識庫內共索引到 {len(existing_notes)} 篇 Markdown 筆記")

    cleaned_entries = []
    seen_terms = set()
    
    # 統計指標
    total_lines = 0
    duplicate_count = 0
    empty_or_comment_count = 0
    missing_target_count = 0

    log_lines = []
    log_lines.append(f"概念詞典清理日誌 - {timestamp}")
    log_lines.append("="*60)

    with open(CONCEPTS_FILE, "r", encoding="utf-8", errors="ignore") as f:
        for line_no, raw_line in enumerate(f, 1):
            total_lines += 1
            line = raw_line.strip()

            # 略過空行與純註解
            if not line or line.startswith("#"):
                empty_or_comment_count += 1
                continue

            # 解析 term 與 target
            if "::" in line:
                parts = line.split("::", 1)
                term = parts[0].strip()
                target = parts[1].strip()
            else:
                term = line.strip()
                target = term

            # 檢查是否為重複詞
            term_lower = term.lower()
            if term_lower in seen_terms:
                duplicate_count += 1
                log_lines.append(f"[行 {line_no} 排除重複] 詞彙: '{term}' (已存在，略過此行)")
                continue

            seen_terms.add(term_lower)

            # 檢查目標筆記是否存在
            target_exists = target in existing_notes
            if not target_exists and target != term:
                missing_target_count += 1
                log_lines.append(f"[行 {line_no} 目標缺漏警告] 詞彙 '{term}' 指定目標 '{target}' 不在庫中")
            
            # 格式標準化輸出
            standardized_entry = f"{term}::{target}" if target != term else term
            cleaned_entries.append(standardized_entry)

    # 依長度由大到小排序，確保長詞優先命中
    cleaned_entries.sort(key=lambda x: len(x.split("::")[0]), reverse=True)

    # 寫入正式修復檔案
    if APPLY_FIX:
        with open(CONCEPTS_FILE, "w", encoding="utf-8") as wf:
            wf.write("# ==================================================\n")
            wf.write(f"# iPAS / IPMVP 概念詞典 (修復更新於: {timestamp})\n")
            wf.write("# 規範格式: 詞彙 或 詞彙::目標檔案名稱\n")
            wf.write("# ==================================================\n\n")
            for entry in cleaned_entries:
                wf.write(f"{entry}\n")

    # 寫入日誌報告
    log_lines.append("="*60)
    log_lines.append(f"原始行數: {total_lines}")
    log_lines.append(f"空行與註解: {empty_or_comment_count}")
    log_lines.append(f"排除重複詞數: {duplicate_count}")
    log_lines.append(f"目標缺漏警告數: {missing_target_count}")
    log_lines.append(f"最終保留有效概念數: {len(cleaned_entries)}")
    log_lines.append(f"修復檔寫入狀態: {'【已成功覆寫更新】' if APPLY_FIX else '【預覽模式未寫入】'}")

    with open(REPORT_FILE, "w", encoding="utf-8") as rf:
        rf.write("\n".join(log_lines))

    print("\n[清理報告摘要]")
    print(f" • 原始詞彙筆數: {total_lines} 行")
    print(f" • 排除重複項目: {duplicate_count} 個")
    print(f" • 目標不存在警告: {missing_target_count} 個 (詳見報告清單)")
    print(f" • 最終有效詞條: {len(cleaned_entries)} 個（已依長度優化排序）")
    print(f" • 詳細稽核日誌: {REPORT_FILE}")

if __name__ == "__main__":
    clean_and_repair_concepts()