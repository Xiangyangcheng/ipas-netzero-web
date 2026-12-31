# -*- coding: utf-8 -*-
"""
link_notes.py - Obsidian 筆記跨篇概念雙向鏈結批次處理腳本 (修正穩定版)
特點：保留原文 ([[目標|原文]])、支援邊界檢查避免英文誤判、相容舊有詞典格式
"""
os_import = __import__('os')
re_import = __import__('re')
json_import = __import__('json')
csv_import = __import__('csv')
from datetime import datetime

VAULT_DIR_DEFAULT = r"C:\Users\xiang\Downloads\my-knowledge-base\my-knowledge-base"

def load_concepts(filepath):
    concepts = []
    if not os_import.path.exists(filepath):
        print(f"[警告] 找不到概念詞典：{filepath}")
        return concepts
    with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            # 支援 '=>' 或 '::' 分隔
            if "=>" in line:
                term, target = line.split("=>", 1)
            elif "::" in line:
                term, target = line.split("::", 1)
            else:
                term, target = line, line
            concepts.append((term.strip(), target.strip()))
    # 依長度降冪排序，長詞優先命中
    concepts.sort(key=lambda x: len(x[0]), reverse=True)
    return concepts

def load_state(filepath):
    if os_import.path.exists(filepath):
        try:
            with open(filepath, "r", encoding="utf-8") as f:
                return json_import.load(f)
        except Exception:
            pass
    return {"processed_files": [], "last_batch": 14}

def collect_target_notes(vault_dir, processed_files):
    notes = []
    exclude_dirs = {".obsidian", ".obsidian-tablet", ".obsidian-mobile", ".trash", "scripts"}
    exclude_files = {"log.md", "README.md"}
    for root, dirs, files in os_import.walk(vault_dir):
        dirs[:] = [d for d in dirs if d not in exclude_dirs]
        for file in files:
            if file.endswith(".md") and file not in exclude_files:
                rel_path = os_import.path.relpath(os_import.path.join(root, file), vault_dir)
                if rel_path not in processed_files:
                    notes.append(rel_path)
    return notes

def process_links(content, concepts, current_title):
    yaml_part = ""
    body_part = content
    if content.startswith("---"):
        parts = content.split("---", 2)
        if len(parts) >= 3:
            yaml_part = "---" + parts[1] + "---\n"
            body_part = parts[2]

    # 保護程式碼區塊與既有鏈結
    placeholders = {}
    def repl_code(match):
        key = f"__CODE_BLOCK_{len(placeholders)}__"
        placeholders[key] = match.group(0)
        return key

    body_part = re_import.sub(r"```[\s\S]*?```", repl_code, body_part)
    body_part = re_import.sub(r"`[^`\n]+`", repl_code, body_part)
    body_part = re_import.sub(r"\[\[.*?\]\]", repl_code, body_part)
    body_part = re_import.sub(r"\[.*?\]\(.*?\)", repl_code, body_part)

    links_added = 0
    added_terms = set()

    for term, target in concepts:
        if term.lower() == current_title.lower():
            continue
        if term in added_terms:
            continue
        
        # 英文單字加邊界檢查 (\b)，中文則正常比對
        if re_import.match(r'^[A-Za-z0-9\s\-\_]+$', term):
            pattern = re_import.compile(r'\b' + re_import.escape(term) + r'\b')
        else:
            pattern = re_import.compile(re_import.escape(term))

        if pattern.search(body_part):
            # 採用 [[目標|原文]] 格式，不破壞原句
            replacement = f"[[{target}|{term}]]" if target != term else f"[[{term}]]"
            body_part, count = pattern.subn(replacement, body_part, count=1)
            if count > 0:
                links_added += count
                added_terms.add(term)

    for key, val in placeholders.items():
        body_part = body_part.replace(key, val)

    return yaml_part + body_part, links_added, list(added_terms)

def main():
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--vault", default=VAULT_DIR_DEFAULT)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--confirm-backup", action="store_true")
    args = parser.parse_args()

    vault_dir = args.vault
    scripts_dir = os_import.path.join(vault_dir, "scripts")
    concepts_file = os_import.path.join(scripts_dir, "concepts.txt")
    state_file = os_import.path.join(scripts_dir, "link_state.json")
    log_dir = os_import.path.join(scripts_dir, "logs")

    concepts = load_concepts(concepts_file)
    state = load_state(state_file)
    processed = set(state.get("processed_files", []))

    remaining = collect_target_notes(vault_dir, processed)
    print(f"==================================================")
    print(f" 概念鏈結系統 | 已處理: {len(processed)} 篇 | 剩餘: {len(remaining)} 篇")
    print(f" 執行模式: {'【正式寫入 APPLY=True】' if args.apply else '【安全預演 APPLY=False】'}")
    print(f"==================================================")

    if not remaining:
        print("[提示] 所有筆記皆已處理完畢！")
        return

    batch = remaining[:15] # 每批最多 15 篇
    print(f"本批預計預演/處理 {len(batch)} 篇筆記...")

    for rel_path in batch:
        full_path = os_import.path.join(vault_dir, rel_path)
        with open(full_path, "r", encoding="utf-8", errors="ignore") as f:
            content = f.read()
        title = os_import.path.splitext(os_import.path.basename(rel_path))[0]
        new_content, count, terms = process_links(content, concepts, title)
        print(f" - {rel_path}: 新增 {count} 個連結 ({', '.join(terms) if terms else '無變更'})")

        if args.apply and args.confirm_backup and count > 0:
            with open(full_path, "w", encoding="utf-8") as wf:
                wf.write(new_content)
            state.setdefault("processed_files", []).append(rel_path)

    if args.apply and args.confirm_backup:
        state["last_batch"] = state.get("last_batch", 14) + 1
        with open(state_file, "w", encoding="utf-8") as sf:
            json_import.dump(state, sf, ensure_ascii=False, indent=2)
        print("[完成] 本批次已正式寫入並更新狀態檔！")
    else:
        print("\n[提示] 以上為安全預演結果。確認無誤後，請加上參數 `--apply --confirm-backup` 執行正式寫入。")

if __name__ == "__main__":
    main()