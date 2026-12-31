import os
import re
import json
from datetime import datetime

VAULT_DIR = "/root/vault"
EXCLUDE_DIRS = {".git", ".obsidian", "scripts", "待排除資料夾"}

def scan_vault():
    md_files = {}
    empty_dirs = []
    all_notes = []

    for root, dirs, files in os.walk(VAULT_DIR):
        dirs[:] = [d for d in dirs if d not in EXCLUDE_DIRS]
        rel_root = os.path.relpath(root, VAULT_DIR)
        
        md_in_dir = [f for f in files if f.endswith(".md")]
        if rel_root != "." and not md_in_dir and not dirs:
            empty_dirs.append(rel_root)

        for f in md_in_dir:
            note_name = f[:-3]
            full_path = os.path.join(root, f)
            md_files[note_name] = full_path
            all_notes.append(full_path)

    broken_links = []
    for path in all_notes:
        try:
            with open(path, "r", encoding="utf-8") as fp:
                content = fp.read()
            links = re.findall(r"\[\[(.*?)(?:\|.*?)?\]\]", content)
            for target in links:
                clean_target = target.split("#")[0].strip()
                if clean_target and clean_target not in md_files:
                    broken_links.append({
                        "file": os.path.relpath(path, VAULT_DIR),
                        "missing_target": clean_target
                    })
        except Exception:
            continue

    report = {
        "checked_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "total_notes": len(all_notes),
        "empty_folders": empty_dirs,
        "broken_links_count": len(broken_links),
        "broken_links": broken_links[:30]
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    scan_vault()
