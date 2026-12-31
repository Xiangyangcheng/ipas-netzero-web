#!/usr/bin/env python3
"""Obsidian Markdown Frontmatter 解析與序列化共用模組（W2）。"""
from __future__ import annotations

import datetime as dt
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import yaml

FRONTMATTER_RE = re.compile(r"^---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(?:\r?\n|$)", re.DOTALL)
WIKILINK_RE = re.compile(r"^\[\[([^\[\]]+)\]\]$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def strip_bom(text: str) -> str:
    """移除 UTF-8 BOM。"""
    return text.lstrip("\ufeff")


def normalize_scalar(val: Any) -> str:
    """將 YAML 純量安全轉為去除首尾空白的字串（保留日期 YYYY-MM-DD）。"""
    if val is None:
        return ""
    if isinstance(val, dt.datetime):
        return val.date().isoformat()
    if isinstance(val, dt.date):
        return val.isoformat()
    if isinstance(val, bool):
        return "true" if val else "false"
    return str(val).strip()


def parse_frontmatter(text: str) -> Tuple[Optional[Dict[str, Any]], str, Optional[str]]:
    """解析 Markdown 的 YAML frontmatter。

    回傳：(frontmatter dict 或 None, 正文內容, 錯誤訊息或 None)
    """
    cleaned = strip_bom(text)
    match = FRONTMATTER_RE.match(cleaned)
    if not match:
        return None, cleaned, None

    raw_yaml = match.group(1)
    body = cleaned[match.end():]
    try:
        loaded = yaml.safe_load(raw_yaml)
    except yaml.YAMLError as exc:
        return None, body, f"YAML 語法錯誤：{exc}"

    if loaded is None:
        return {}, body, None
    if not isinstance(loaded, dict):
        return None, body, "Frontmatter 根節點必須為 YAML 映射（key: value）"
    return loaded, body, None


def read_markdown_frontmatter(path: Path) -> Tuple[Optional[Dict[str, Any]], str, Optional[str]]:
    """讀取檔案並解析 YAML frontmatter（UTF-8，自動去除 BOM）。"""
    try:
        raw = path.read_text(encoding="utf-8-sig")
    except (OSError, UnicodeDecodeError) as exc:
        return None, "", f"無法以 UTF-8 讀取檔案：{exc}"
    return parse_frontmatter(raw)


def _format_yaml_value(value: Any) -> List[str]:
    """將單一欄位值序列化為 YAML（長文字或多行文字使用區塊純量 |）。"""
    if value is None or value == "":
        return ['""']
    if isinstance(value, bool):
        return ["true" if value else "false"]
    if isinstance(value, (int, float)):
        return [str(value)]
    if isinstance(value, list):
        if not value:
            return ["[]"]
        dumped = yaml.safe_dump(value, allow_unicode=True, default_flow_style=True).strip()
        return [dumped]

    text = str(value)
    if "\n" in text or len(text) > 80:
        lines = ["|"]
        for ln in text.splitlines():
            lines.append(f"  {ln}" if ln else "")
        return lines

    # 使用雙引號避免冒號、方括號（如 [[wikilink]]）或數字字串造成 YAML 歧義
    escaped = text.replace("\\", "\\\\").replace('"', '\\"')
    return [f'"{escaped}"']


def dump_frontmatter(data: Dict[str, Any], key_order: Optional[List[str]] = None) -> str:
    """以確定性欄位順序輸出 YAML frontmatter 區塊（LF 換行）。"""
    ordered_keys: List[str] = []
    if key_order:
        for k in key_order:
            if k in data:
                ordered_keys.append(k)
    for k in data.keys():
        if k not in ordered_keys:
            ordered_keys.append(k)

    lines: List[str] = ["---"]
    for key in ordered_keys:
        val_lines = _format_yaml_value(data[key])
        if len(val_lines) == 1:
            lines.append(f"{key}: {val_lines[0]}")
        else:
            lines.append(f"{key}: {val_lines[0]}")
            lines.extend(val_lines[1:])
    lines.append("---")
    return "\n".join(lines) + "\n"


def is_valid_date_str(val: str) -> bool:
    """驗證字串是否為合法 YYYY-MM-DD 日期。"""
    if not DATE_RE.match(val):
        return False
    try:
        dt.date.fromisoformat(val)
        return True
    except ValueError:
        return False


def extract_wikilink_target(wikilink: str) -> Optional[str]:
    """從 [[目標筆記#標題|別名]] 萃取出目標筆記名稱／相對路徑。"""
    m = WIKILINK_RE.match(wikilink.strip())
    if not m:
        return None
    inner = m.group(1).strip()
    inner = inner.split("|", 1)[0].strip()
    inner = inner.split("#", 1)[0].strip()
    return inner or None
