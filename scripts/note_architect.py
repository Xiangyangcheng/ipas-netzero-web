#!/usr/bin/env python3
from __future__ import annotations
import os, re, sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Set

ROOT = Path(os.getenv("HERMES_REPO_ROOT", Path.cwd())).resolve()
IGNORED_DIRS = {".git", ".obsidian", ".obsidian-tablet", ".obsidian-mobile", ".trash", "memory-bank", "tests", "scripts", ".github", "test-reports", "state", "config", "data", "content"}
REPORT_NOTE = ROOT / "_待處理與斷鏈清單.md"

def run_architect() -> int:
    all_md: List[Path] = []
    existing_stems: Set[str] = set()
    domain_counts: Dict[str, int] = {"IPAS": 0, "IPMVP": 0, "COMMON": 0}

    for p in ROOT.rglob("*.md"):
        if any(part in IGNORED_DIRS for part in p.parts):
            continue
        all_md.append(p)
        existing_stems.add(p.stem.lower())
        txt = p.read_text(encoding="utf-8", errors="ignore")
        m = re.search(r"^domain:\s*([A-Za-z]+)", txt, re.MULTILINE)
        dom = m.group(1).upper() if m else "COMMON"
        domain_counts[dom] = domain_counts.get(dom, 0) + 1

    broken_links: List[str] = []
    link_pat = re.compile(r"\[\[([^\]ert{}#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]")

    for p in all_md:
        if p.name.startswith("_"):
            continue
        txt = p.read_text(encoding="utf-8", errors="ignore")
        for target in link_pat.findall(txt):
            clean_target = Path(target.strip()).stem.lower()
            if clean_target and clean_target not in existing_stems:
                broken_links.append(f"- `{p.relative_to(ROOT)}` -> `[[{target.strip()}]]`（待建立）")

    now_iso = datetime.now(timezone.utc).isoformat()
    unique_broken = sorted(set(broken_links))
    report = (
        f"# 知識庫巡檢與待建立連結清單\n\n"
        f"- **巡檢時間 (UTC)**：{now_iso}\n"
        f"- **知識庫總筆記數**：{len(all_md)} 篇\n"
        f"- **領域分布**：IPAS={domain_counts.get('IPAS', 0)} | IPMVP={domain_counts.get('IPMVP', 0)} | COMMON={domain_counts.get('COMMON', 0)}\n"
        f"- **待補齊雙向連結數**：{len(unique_broken)} 條\n\n"
        f"## 待建立連結明細（避免無聲斷鏈）\n"
        + ("\n".join(unique_broken[:50]) if unique_broken else "- 目前無斷鏈或待建立筆記。")
        + "\n"
    )
    REPORT_NOTE.write_text(report, encoding="utf-8")
    print(f"=== B 筆記架構師巡檢完成 | 總筆記={len(all_md)} | 偵測待建立連結={len(unique_broken)} ===")
    return 0

if __name__ == "__main__":
    sys.exit(run_architect())
