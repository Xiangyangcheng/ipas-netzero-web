#!/usr/bin/env python3
"""金鑰與機密樣式掃描工具（W1-13）。

支援掃描 Git 暫存區（--staged）、Git 追蹤檔案（--git-tracked）或指定路徑；
僅輸出檔名、行號與規則名稱，絕不印出實際疑似金鑰內容。
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path
from typing import Iterable, List, Pattern, Tuple

BINARY_SUFFIXES = {
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".pdf",
    ".zip", ".tar", ".gz", ".7z", ".docx", ".xlsx", ".pyc", ".woff", ".woff2",
}

OBSIDIAN_DIRS = {".obsidian", ".obsidian-tablet", ".obsidian-mobile"}
OBSIDIAN_PLUGIN_BUNDLE_NAMES = {"main.js", "styles.css"}

FORBIDDEN_FILENAME_PATTERNS: List[Tuple[str, Pattern[str]]] = [
    ("sensitive_key_file", re.compile(r"(?i)(?:^|/)(?:\.hermes_keys\.env|.*gemini\.key\.txt|.*\.key\.txt|.*\.pem)$")),
]

SECRET_RULES: List[Tuple[str, Pattern[str]]] = [
    ("google_api_key", re.compile(r"AIza[0-9A-Za-z_-]{30,}")),
    ("openai_or_openrouter_key", re.compile(r"sk-(?:or-v1-)?[A-Za-z0-9_-]{20,}")),
    ("groq_api_key", re.compile(r"gsk_[A-Za-z0-9]{20,}")),
    ("github_token", re.compile(r"(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})")),
    ("private_key_block", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----")),
]


def _git_file_list(repo_root: Path, staged_only: bool) -> List[Path]:
    cmd = (
        ["git", "-C", str(repo_root), "diff", "--cached", "--name-only", "--diff-filter=ACMR"]
        if staged_only
        else ["git", "-C", str(repo_root), "ls-files"]
    )
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        return []
    paths: List[Path] = []
    for line in proc.stdout.splitlines():
        rel = line.strip()
        if not rel:
            continue
        candidate = repo_root / rel
        if candidate.is_file():
            paths.append(candidate)
    return paths


def _collect_paths(targets: List[str]) -> List[Path]:
    result: List[Path] = []
    for raw in targets:
        p = Path(raw)
        if p.is_file():
            result.append(p)
        elif p.is_dir():
            for child in sorted(p.rglob("*")):
                if ".git" in child.parts:
                    continue
                if child.is_file():
                    result.append(child)
    return result


def _is_obsidian_plugin_bundle(path: Path) -> bool:
    """排除 Obsidian 第三方外掛的壓縮程式碼與樣式表（仍保留掃描 data.json）。"""
    parts = path.parts
    return (
        path.name in OBSIDIAN_PLUGIN_BUNDLE_NAMES
        and "plugins" in parts
        and any(p in OBSIDIAN_DIRS for p in parts)
    )


def scan_files(paths: Iterable[Path], base: Path) -> List[Tuple[str, int, str]]:
    findings: List[Tuple[str, int, str]] = []
    for path in paths:
        rel = (
            str(path.resolve().relative_to(base.resolve()))
            if path.resolve().is_relative_to(base.resolve())
            else str(path)
        )
        rel_posix = rel.replace("\\", "/")
        for rule_name, fpat in FORBIDDEN_FILENAME_PATTERNS:
            if fpat.search(rel_posix):
                findings.append((rel, 0, rule_name))
        if _is_obsidian_plugin_bundle(path):
            continue
        if path.suffix.lower() in BINARY_SUFFIXES:
            continue
        try:
            text = path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        for lineno, line in enumerate(text.splitlines(), start=1):
            for rule_name, pattern in SECRET_RULES:
                if pattern.search(line):
                    findings.append((rel, lineno, rule_name))
    return findings


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="掃描檔案是否誤含明文金鑰或憑證")
    parser.add_argument("--repo-root", default=".", help="Git 倉庫根目錄")
    parser.add_argument("--staged", action="store_true", help="僅掃描 Git 暫存區（pre-commit 用）")
    parser.add_argument("--git-tracked", action="store_true", help="掃描所有 Git 已追蹤檔案")
    parser.add_argument("paths", nargs="*", help="指定掃描檔案或目錄")
    args = parser.parse_args(argv)

    repo_root = Path(args.repo_root).resolve()
    files: List[Path] = []
    if args.staged:
        files = _git_file_list(repo_root, staged_only=True)
    elif args.git_tracked:
        files = _git_file_list(repo_root, staged_only=False)
    elif args.paths:
        files = _collect_paths(args.paths)
    else:
        files = _git_file_list(repo_root, staged_only=False)

    findings = scan_files(files, repo_root)
    if findings:
        for rel, lineno, rule_name in findings:
            print(f"[SECRET_LEAK] {rel}:{lineno} 命中規則 {rule_name}", file=sys.stderr)
        print(f"[SECRET_SCAN] 偵測到 {len(findings)} 筆疑似金鑰，已攔截。", file=sys.stderr)
        return 1

    print(f"[SECRET_SCAN] 已掃描 {len(files)} 個檔案，金鑰命中數：0。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
