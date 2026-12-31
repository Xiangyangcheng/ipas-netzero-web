#!/usr/bin/env python3
from __future__ import annotations
import hashlib, json, os, re, sys, urllib.parse, urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Set
import yaml

ROOT = Path(os.getenv("HERMES_REPO_ROOT", Path.cwd())).resolve()
CONFIG_PATH = ROOT / "config" / "reg_sources.yaml"
LEDGER_PATH = ROOT / "state" / "reg_dedup_ledger.json"
OUTPUT_DIR = ROOT / "content" / "00_法規與標準快訊"
TIMEOUT_SEC = int(os.getenv("HERMES_HTTP_TIMEOUT", "20"))
DRY_RUN = os.getenv("DRY_RUN", "true").lower() == "true"

def load_config() -> Dict[str, Any]:
    return yaml.safe_load(CONFIG_PATH.read_text(encoding="utf-8")) or {}

def load_ledger() -> Dict[str, Any]:
    if not LEDGER_PATH.exists():
        return {"seen_hashes": {}, "last_run_utc": None}
    try:
        return json.loads(LEDGER_PATH.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        LEDGER_PATH.replace(LEDGER_PATH.with_suffix(".corrupted.bak"))
        return {"seen_hashes": {}, "last_run_utc": None}

def save_ledger(ledger: Dict[str, Any]) -> None:
    LEDGER_PATH.parent.mkdir(parents=True, exist_ok=True)
    ledger["last_run_utc"] = datetime.now(timezone.utc).isoformat()
    LEDGER_PATH.write_text(json.dumps(ledger, ensure_ascii=False, indent=2), encoding="utf-8")

def is_whitelisted_url(url: str, allowed_domains: Set[str]) -> bool:
    parsed = urllib.parse.urlparse(url)
    host = (parsed.hostname or "").lower()
    return parsed.scheme == "https" and any(host == d or host.endswith("." + d) for d in allowed_domains)

def extract_clean_text(html: str) -> str:
    no_script = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", html, flags=re.DOTALL | re.IGNORECASE)
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", no_script)).strip()

def compute_content_hash(url: str, clean_text: str) -> str:
    return hashlib.sha256(f"{url.strip()}::{clean_text[:8000]}".encode("utf-8")).hexdigest()

def fetch_source_html(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "Hermes-RegCollector-v6/1.0"})
    with urllib.request.urlopen(req, timeout=TIMEOUT_SEC) as resp:
        raw = resp.read(512_000)
        try: return raw.decode("utf-8")
        except UnicodeDecodeError: return raw.decode("cp950", errors="replace")

def write_obsidian_note(src: Dict[str, Any], content_hash: str, preview_text: str) -> Path:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    now_utc = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    now_iso = datetime.now(timezone.utc).isoformat()
    safe_id = re.sub(r"[^a-zA-Z0-9_-]", "_", src["id"])
    note_path = OUTPUT_DIR / f"{now_utc}_{safe_id}_{content_hash[:8]}.md"
    if note_path.exists():
        return note_path
    title = f"{src['name']} 更新快訊 ({now_utc})"
    fm = (
        f"---\ntitle: \"{title}\"\ndomain: {src.get('domain', 'COMMON')}\n"
        f"topic: \"{src.get('topic', '法規動態')}\"\nsource: \"{src['name']}\"\n"
        f"source_url: \"{src['url']}\"\nsource_date: \"{now_utc}\"\n"
        f"created_at: \"{now_iso}\"\ncontent_hash: \"{content_hash}\"\nstatus: pending_llm_summary\n---\n\n"
    )
    idx = max(preview_text.find("法規名稱："), preview_text.find("修正日期："), 0)
    core = preview_text[idx:idx+450]
    body = f"# {title}\n\n- **來源**：{src['name']}\n- **網址**：{src['url']}\n- **擷取時間**：{now_iso}\n\n> {core}...\n"
    note_path.write_text(fm + body, encoding="utf-8")
    return note_path

def run_collector(mock_mode: bool = False) -> int:
    cfg = load_config()
    allowed = {d.lower().strip() for d in cfg.get("allowed_domains", [])}
    sources = cfg.get("sources", [])
    ledger = load_ledger()
    seen = ledger.setdefault("seen_hashes", {})
    new_cnt = dup_cnt = blk_cnt = err_cnt = 0
    print(f"=== A 法規搜集員啟動 | 白名單={len(allowed)} | 來源={len(sources)} | MOCK={mock_mode} ===")
    for src in sources:
        url, sid = src.get("url", ""), src.get("id", "unknown")
        if not is_whitelisted_url(url, allowed):
            print(f"  🚫 [BLOCKED] 非白名單: {sid}"); blk_cnt += 1; continue
        try:
            text = f"模擬官方公告：{src['name']} 2026最新碳費與節能規範。" if mock_mode else extract_clean_text(fetch_source_html(url))
        except Exception as e:
            print(f"  ⚠️ [ISOLATED_ERROR] {sid}: {e}"); err_cnt += 1; continue
        if len(text) < 120 or any(k in text for k in ("網址並不存在", "網頁或檔案不存在", "Page Not Found", "404 Not Found", "此頁面不存在")):
            print(f"  🚫 [SOFT_404_BLOCK] 偵測到無效/錯誤頁面內容，已攔截不建檔: {sid}"); err_cnt += 1; continue
        h = compute_content_hash(url, text)
        if h in seen:
            print(f"  ⏭️ [DEDUP_SKIP] 無異動: {sid} ({h[:12]})"); dup_cnt += 1; continue
        nf = write_obsidian_note(src, h, text)
        seen[h] = {"source_id": sid, "url": url, "captured_at": datetime.now(timezone.utc).isoformat(), "note_path": str(nf.relative_to(ROOT))}
        new_cnt += 1
        print(f"  ✅ [NEW_CAPTURED] 已建檔: {nf.relative_to(ROOT)}")
    save_ledger(ledger)
    print(f"📊 結算：新增={new_cnt} | 重複跳過={dup_cnt} | 攔截={blk_cnt} | 隔離失敗={err_cnt}")
    return 0

if __name__ == "__main__":
    sys.exit(run_collector(mock_mode=("--mock" in sys.argv or DRY_RUN)))
