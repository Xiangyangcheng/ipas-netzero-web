#!/usr/bin/env python3
from datetime import datetime, timezone
from pathlib import Path
import re

ROOT = Path.cwd()
SYSTEM_FILES = {"index.md", "readme.md", "agents.md", "claude.md", "首頁.md", "hermes_sync_workflow.md", "obsidian_雲端大檔連結索引.md"}
IGNORED_DIRS = {".git", ".obsidian", ".obsidian-tablet", ".obsidian-mobile", "memory-bank", "tests", "scripts", ".github", "test-reports"}

now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d")
updated = 0

for md in ROOT.rglob("*.md"):
    if any(p in IGNORED_DIRS for p in md.parts):
        continue
    if md.name.lower() in SYSTEM_FILES or md.name.startswith("_"):
        continue

    text = md.read_text(encoding="utf-8")
    if not text.strip():
        continue

    # 依路徑自動判斷 domain (IPAS / IPMVP / COMMON)
    path_str = str(md.relative_to(ROOT)).upper()
    domain = "IPMVP" if "IPMVP" in path_str else ("IPAS" if ("IPAS" in path_str or "科目" in path_str or "GHG" in path_str) else "COMMON")
    title = md.stem

    defaults = {
        "title": f'"{title}"',
        "domain": domain,
        "topic": f'"{md.parent.name if md.parent != ROOT else "總覽"}"',
        "source": '"Legacy_Vault"',
        "source_date": f'"{now_iso}"',
        "created_at": f'"{now_iso}"',
        "status": "legacy_imported",
    }

    match = re.match(r"^---\s*\n(.*?)\n---\s*\n(.*)$", text, re.DOTALL)
    if match:
        fm_body, content = match.group(1), match.group(2)
        existing_keys = {line.split(":", 1)[0].strip() for line in fm_body.splitlines() if ":" in line}
        add_lines = [f"{k}: {v}" for k, v in defaults.items() if k not in existing_keys]
        if add_lines:
            new_text = f"---\n{fm_body.rstrip()}\n" + "\n".join(add_lines) + f"\n---\n{content}"
            md.write_text(new_text, encoding="utf-8")
            updated += 1
    else:
        fm_lines = [f"{k}: {v}" for k, v in defaults.items()]
        new_text = "---\n" + "\n".join(fm_lines) + "\n---\n\n" + text
        md.write_text(new_text, encoding="utf-8")
        updated += 1

print(f"✅ 已無損補齊 {updated} 份知識筆記的 YAML Frontmatter。")
