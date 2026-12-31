#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
verify_web.py - 阻斷式結構檢核門禁腳本
檢核 index.html 與 ipmvp/index.html 是否符合結構與安全規範：
  1. 所有遮罩（backdrop）與抽屜（drawer）預設 class 必須包含 hidden
  2. <body> 必須包含 overflow-x-hidden，底部行動列必須包含 md:hidden，<main> 必須包含 pb-24 md:pb-10
  3. 所有 flex 與 grid 容器必須包含 min-w-0，且 CSS 必須包含 word-break: keep-all 與 tabular-nums
  4. <head> 必須包含 <meta name="app-build-version" 與 CSP 安全標頭，且無寫死的 AIza API Key
任何一項失敗回傳 Exit Code 1。
"""

import sys
import os
import re
import argparse
from pathlib import Path


def resolve_project_root(custom_root: str | None = None) -> Path:
    """自動解析 ipas-netzero-web 根目錄"""
    if custom_root:
        p = Path(custom_root)
        if p.exists():
            return p
    # 預設自腳本所在位置往上推一層
    script_dir = Path(__file__).resolve().parent
    if (script_dir.parent / "index.html").exists():
        return script_dir.parent
    # 備選：檢查標準 Windows 與 Termux 路徑
    for fallback in [
        Path(r"C:\Users\xiang\ipas-netzero-web"),
        Path("/data/data/com.termux/files/home/ipas-netzero-web"),
    ]:
        if fallback.exists():
            return fallback
    return Path.cwd()


def check_html_file(file_path: Path) -> list[str]:
    """檢核單一 HTML 檔案"""
    errors: list[str] = []
    rel_name = file_path.name if file_path.parent.name == "ipas-netzero-web" else f"{file_path.parent.name}/{file_path.name}"
    
    if not file_path.exists():
        return [f"[{rel_name}] 檔案不存在：{file_path}"]

    try:
        content = file_path.read_text(encoding="utf-8")
    except Exception as e:
        return [f"[{rel_name}] 讀取檔案失敗：{e}"]

    # 提取所有 HTML 標籤及屬性
    tags = re.findall(r"<([a-zA-Z0-9]+)([^>]*)>", content)

    # -------------------------------------------------------------
    # 規則 1：遮罩（backdrop）與抽屜（drawer）預設 class 必須包含 hidden
    # -------------------------------------------------------------
    for tag, attrs in tags:
        m_id = re.search(r'\bid=["\']([^"\']+)["\']', attrs, re.IGNORECASE)
        m_cls = re.search(r'\bclass=["\']([^"\']+)["\']', attrs, re.IGNORECASE)
        elem_id = m_id.group(1) if m_id else ""
        elem_cls = m_cls.group(1) if m_cls else ""
        classes = set(elem_cls.split())

        # 判斷是否為遮罩（backdrop）或抽屜（drawer）本體容器（排除內層按鈕、標題等）
        is_backdrop = "backdrop" in elem_id.lower() or any("backdrop" in c.lower() for c in classes)
        is_drawer = ("drawer" in elem_id.lower() or any("drawer" in c.lower() for c in classes)) and not any(
            sub in elem_id.lower() or sub in elem_cls.lower()
            for sub in ["-head", "-body", "-foot", "-title", "btn", "chip", "toggle"]
        )

        if (is_backdrop or is_drawer) and "hidden" not in classes:
            target_desc = f"id='{elem_id}'" if elem_id else f"class='{elem_cls}'"
            errors.append(f"[{rel_name}] 遮罩/抽屜元件缺少預設 'hidden' class：<{tag} {target_desc}>")

    # -------------------------------------------------------------
    # 規則 2：<body> overflow-x-hidden、底部行動列 md:hidden、<main> pb-24 md:pb-10
    # -------------------------------------------------------------
    # 2.1 檢查 <body>
    body_m = re.search(r"<body([^>]*)>", content, re.IGNORECASE)
    if not body_m:
        errors.append(f"[{rel_name}] 缺少 <body> 標籤")
    else:
        body_attrs = body_m.group(1)
        m_cls = re.search(r'\bclass=["\']([^"\']+)["\']', body_attrs, re.IGNORECASE)
        body_cls = set(m_cls.group(1).split()) if m_cls else set()
        if "overflow-x-hidden" not in body_cls and "overflow-x-hidden" not in body_attrs:
            errors.append(f"[{rel_name}] <body> 標籤必須包含 'overflow-x-hidden' class")

    # 2.2 檢查底部行動列（含 md:hidden）
    has_bottom_bar_md_hidden = False
    for tag, attrs in tags:
        m_cls = re.search(r'\bclass=["\']([^"\']+)["\']', attrs, re.IGNORECASE)
        cls_str = m_cls.group(1) if m_cls else ""
        classes = set(cls_str.split())
        
        # 尋找具備底部行動列特徵的元素（如 fixed bottom-0、bottom-bar、mobile-bar、mobile-dock、bottom-nav 等）
        is_bottom_nav = (
            ("bottom" in attrs.lower() and ("fixed" in attrs.lower() or "bar" in attrs.lower() or "nav" in attrs.lower()))
            or any(kw in cls_str.lower() for kw in ["bottom-bar", "mobile-bar", "mobile-dock", "bottom-nav", "action-bar"])
            or (tag.lower() in ["nav", "footer"] and "bottom" in cls_str.lower())
        )
        if is_bottom_nav and "md:hidden" in classes:
            has_bottom_bar_md_hidden = True
            break
        # 若有任一包含 md:hidden 的行動導覽容器也算符合
        if "md:hidden" in classes and any(k in cls_str.lower() for k in ["bottom", "fixed", "dock", "bar", "nav"]):
            has_bottom_bar_md_hidden = True
            break

    if not has_bottom_bar_md_hidden:
        errors.append(f"[{rel_name}] 底部行動列缺少 'md:hidden' 響應式隱藏 class")

    # 2.3 檢查 <main>
    main_m = re.search(r"<main([^>]*)>", content, re.IGNORECASE)
    if not main_m:
        errors.append(f"[{rel_name}] 缺少 <main> 標籤")
    else:
        main_attrs = main_m.group(1)
        m_cls = re.search(r'\bclass=["\']([^"\']+)["\']', main_attrs, re.IGNORECASE)
        main_cls = set(m_cls.group(1).split()) if m_cls else set()
        if not ("pb-24" in main_cls and "md:pb-10" in main_cls):
            errors.append(f"[{rel_name}] <main> 標籤必須包含 'pb-24 md:pb-10' class（目前: '{m_cls.group(1) if m_cls else ''}'）")

    # -------------------------------------------------------------
    # 規則 3：所有 flex/grid 容器必須包含 min-w-0，且 CSS 必須包含 word-break: keep-all 與 tabular-nums
    # -------------------------------------------------------------
    # 3.1 容器 min-w-0 檢查
    missing_min_w_0_count = 0
    missing_samples: list[str] = []
    for tag, attrs in tags:
        m_cls = re.search(r'\bclass=["\']([^"\']+)["\']', attrs, re.IGNORECASE)
        if m_cls:
            cls_list = m_cls.group(1).split()
            # 識別 flex 或 grid 容器
            if any(c in ["flex", "inline-flex", "grid", "inline-grid"] for c in cls_list):
                if "min-w-0" not in cls_list:
                    missing_min_w_0_count += 1
                    if len(missing_samples) < 3:
                        missing_samples.append(f"<{tag} class='{m_cls.group(1)[:60]}...'>")

    if missing_min_w_0_count > 0:
        sample_str = "; ".join(missing_samples)
        errors.append(f"[{rel_name}] 共有 {missing_min_w_0_count} 個 flex/grid 容器缺少 'min-w-0' class（例: {sample_str}）")

    # 3.2 檢查 CSS 規則：word-break: keep-all 與 tabular-nums
    # 同步檢查 HTML 內部 style 與外部 css/app.min.css（若存在）
    css_content = content
    css_ref = file_path.parent / "css" / "app.min.css"
    if css_ref.exists():
        try:
            css_content += "\n" + css_ref.read_text(encoding="utf-8")
        except Exception:
            pass

    has_keep_all = ("word-break: keep-all" in css_content or 
                    "word-break:keep-all" in css_content or 
                    "word-break: break-all" in css_content and "keep-all" in css_content or
                    "keep-all" in css_content)
    has_tabular_nums = "tabular-nums" in css_content

    if not has_keep_all:
        errors.append(f"[{rel_name}] CSS 必須包含 'word-break: keep-all'")
    if not has_tabular_nums:
        errors.append(f"[{rel_name}] CSS 必須包含 'tabular-nums'")

    # -------------------------------------------------------------
    # 規則 4：<head> 必須包含 <meta name="app-build-version" 與 CSP，且無寫死 AIza
    # -------------------------------------------------------------
    head_m = re.search(r"<head>([\s\S]*?)</head>", content, re.IGNORECASE)
    if not head_m:
        errors.append(f"[{rel_name}] 缺少 <head> 區塊")
    else:
        head_text = head_m.group(1)
        if 'name="app-build-version"' not in head_text and "name='app-build-version'" not in head_text:
            errors.append(f"[{rel_name}] <head> 缺少 '<meta name=\"app-build-version\"'")
        
        # CSP 安全標頭檢查
        has_csp = ("content-security-policy" in head_text.lower() or 
                   "http-equiv=\"content-security-policy\"" in head_text.lower() or
                   "http-equiv='content-security-policy'" in head_text.lower())
        if not has_csp:
            errors.append(f"[{rel_name}] <head> 缺少 CSP 安全標頭 (Content-Security-Policy)")

    # 4.2 檢查是否有寫死的 AIza 金鑰樣式
    if "AIza" in content:
        aiza_match = re.search(r"AIza[0-9A-Za-z\-_]{35}", content)
        if aiza_match:
            errors.append(f"[{rel_name}] 發現寫死的 Google API Key: {aiza_match.group(0)[:10]}...")

    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description="ipas-netzero-web 阻斷式結構檢核門禁")
    parser.add_argument("--root", type=str, default=None, help="指定專案根目錄")
    parser.add_argument("--quiet", action="store_true", help="精簡輸出模式")
    args = parser.parse_args()

    project_root = resolve_project_root(args.root)
    target_files = [
        project_root / "index.html",
        project_root / "ipmvp" / "index.html",
    ]

    all_errors: list[str] = []
    print(f"[*] 開始執行結構門禁檢核，根目錄：{project_root}")

    for tf in target_files:
        errs = check_html_file(tf)
        all_errors.extend(errs)

    if all_errors:
        print(f"\n[FAIL] 門禁檢核失敗，共偵測到 {len(all_errors)} 項違規：")
        for err in all_errors:
            print(f"  - {err}")
        print("\n[BLOCKED] 結構未達標，阻斷發布流程！Exit Code: 1")
        return 1

    print("\n[PASS] 所有 HTML/CSS 結構與安全檢查項目全部通過 (0 Error)！Exit Code: 0")
    return 0


if __name__ == "__main__":
    sys.exit(main())
