#!/usr/bin/env python3
"""
LLM Wiki 輔助工具 (Search, Log Tail & Lint Health-Check — 支援 [[WikiLinks]] 與標準 Markdown 連結)
用法：
  python3 scripts/wiki_search.py "<關鍵字>"       # 搜尋 wiki/ 與 raw/ 內的相關段落
  python3 scripts/wiki_search.py --lint          # 檢查孤立頁面 (Orphans)、失效連結與 YAML Frontmatter
  python3 scripts/wiki_search.py --log [N]       # 顯示最近 N 筆操作日誌 (預設 5 筆)
"""
import argparse
import re
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
WIKI_DIR = BASE_DIR / "wiki"
RAW_DIR = BASE_DIR / "raw"
LOG_FILE = WIKI_DIR / "log.md"


def show_recent_logs(count: int = 5):
    if not LOG_FILE.exists():
        print("找不到 wiki/log.md")
        return
    lines = LOG_FILE.read_text(encoding="utf-8").splitlines()
    entries = [line for line in lines if line.startswith("## [")]
    print(f"=== 最近 {min(count, len(entries))} 筆 Wiki 操作日誌 ===")
    for entry in entries[-count:]:
        print(entry)


def search_wiki(query: str):
    terms = [t.lower() for t in query.split() if t.strip()]
    if not terms:
        print("請輸入搜尋關鍵字。")
        return

    results = []
    for folder in [WIKI_DIR, RAW_DIR]:
        if not folder.exists():
            continue
        for md_file in folder.rglob("*.md"):
            text = md_file.read_text(encoding="utf-8")
            text_lower = text.lower()
            score = sum(text_lower.count(t) for t in terms)
            if score > 0:
                rel_path = md_file.relative_to(BASE_DIR)
                snippets = []
                for idx, line in enumerate(text.splitlines(), 1):
                    if any(t in line.lower() for t in terms):
                        snippets.append(f"  L{idx}: {line.strip()[:120]}")
                        if len(snippets) >= 3:
                            break
                results.append((score, str(rel_path), snippets))

    results.sort(key=lambda x: x[0], reverse=True)
    print(f"=== 搜尋結果：'{query}' (共找到 {len(results)} 個檔案) ===")
    for score, rel_path, snippets in results:
        print(f"\n[權重 {score}] {rel_path}")
        for s in snippets:
            print(s)


def run_lint():
    print("=== 執行 LLM Wiki 結構健康檢查 (Lint - 支援 [[WikiLinks]] 雙向連結) ===")
    if not WIKI_DIR.exists():
        print("找不到 wiki/ 目錄！")
        return

    md_files = list(WIKI_DIR.rglob("*.md"))
    all_rel_paths = {f.relative_to(WIKI_DIR).as_posix() for f in md_files}
    stem_to_rel = {}
    for f in md_files:
        rel_p = f.relative_to(WIKI_DIR).as_posix()
        stem_to_rel[f.stem.lower()] = rel_p
        stem_to_rel[rel_p[:-3].lower()] = rel_p

    inbound_links = {p: 0 for p in all_rel_paths}

    md_link_pattern = re.compile(r"\[[^\]]+\]\(([^)#]+)(?:#[^)]*)?\)")
    wikilink_pattern = re.compile(r"\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]")

    broken_links = []
    missing_frontmatter = []

    for f in md_files:
        rel_f = f.relative_to(WIKI_DIR).as_posix()
        content = f.read_text(encoding="utf-8")
        content_no_code = re.sub(r"`[^`]+`", "", content)

        if rel_f not in ("index.md", "Home.md", "log.md") and not content.startswith("---\n"):
            missing_frontmatter.append(rel_f)

        # 1. Check [[WikiLinks]]
        for match in wikilink_pattern.finditer(content_no_code):
            target_key = match.group(1).strip().lower()
            if target_key.endswith(".md"):
                target_key = target_key[:-3]
            if target_key in stem_to_rel:
                target_rel = stem_to_rel[target_key]
                if target_rel != rel_f:
                    inbound_links[target_rel] += 1
            else:
                broken_links.append((rel_f, f"[[{match.group(1)}]]"))

        # 2. Check standard Markdown relative links
        for match in md_link_pattern.finditer(content_no_code):
            target = match.group(1).strip()
            if target.startswith(("http://", "https://", "mailto:")):
                continue
            target_path = (f.parent / target).resolve()
            if not target_path.exists():
                broken_links.append((rel_f, target))
            else:
                try:
                    target_rel = target_path.relative_to(WIKI_DIR).as_posix()
                    if target_rel in inbound_links and target_rel != rel_f:
                        inbound_links[target_rel] += 1
                except ValueError:
                    pass

    orphans = [
        p for p, count in inbound_links.items()
        if count == 0 and p not in ("index.md", "Home.md", "log.md")
    ]

    print(f"- 掃描 Wiki 頁面總數：{len(md_files)} 頁")
    print(f"- 缺少 YAML Frontmatter 頁面：{len(missing_frontmatter)} 頁 {missing_frontmatter if missing_frontmatter else '✅'}")
    print(f"- 失效的內部連結 (Broken Links)：{len(broken_links)} 個 {broken_links if broken_links else '✅'}")
    print(f"- 孤立頁面 (Orphan Pages，無任何連入連結)：{len(orphans)} 頁 {orphans if orphans else '✅'}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="LLM Wiki 輔助工具")
    parser.add_argument("query", nargs="?", help="搜尋關鍵字")
    parser.add_argument("--lint", action="store_true", help="執行 Wiki 結構健康檢查")
    parser.add_argument("--log", nargs="?", const=5, type=int, help="顯示最近 N 筆操作日誌")
    args = parser.parse_args()

    if args.lint:
        run_lint()
    elif args.log is not None:
        show_recent_logs(args.log)
    elif args.query:
        search_wiki(args.query)
    else:
        parser.print_help()
