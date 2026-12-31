# -*- coding: utf-8 -*-
r"""
步驟一：環境與基礎建設同步腳本 (sync_infrastructure_step1.py)
儲存位置：C:\Users\xiang\Downloads\my-knowledge-base\my-knowledge-base\scripts\sync_infrastructure_step1.py
功能：向 GAS Web App 拉取最新雲端法規清單、14 題待複習錯題與學習績效，自動寫入本機 Obsidian 知識庫節點
"""
import json
import urllib.request
from pathlib import Path
from datetime import datetime

VAULT_DIR = Path(r"C:\Users\xiang\Downloads\my-knowledge-base\my-knowledge-base")
# 您可直接將瀏覽器測試成功的網址貼在下方引號內（若未修改，執行時會自動提示您貼上並記憶）
GAS_WEBAPP_URL = "請填入您的_GAS_WEB_APP_EXEC_網址"


def format_pct(val):
    s = str(val or "0%").strip()
    if s.endswith("%"):
        return s
    try:
        num = float(s)
        if 0 < num <= 1.0:
            return f"{num * 100:.1f}%"
        return f"{num:.1f}%"
    except Exception:
        return s


def resolve_endpoint_url():
    log_dir = VAULT_DIR / "scripts" / "logs"
    log_dir.mkdir(parents=True, exist_ok=True)
    url_cache_file = log_dir / "gas_webapp_url.txt"

    raw_url = GAS_WEBAPP_URL.strip()
    if "請填入" in raw_url or not raw_url.startswith("http"):
        if url_cache_file.exists():
            raw_url = url_cache_file.read_text(encoding="utf-8").strip()
        if "請填入" in raw_url or not raw_url.startswith("http"):
            print("============================================================")
            raw_url = input("👉 請貼上剛才瀏覽器測試成功的網址（按滑鼠右鍵貼上後按 Enter）：").strip()
            if raw_url.startswith("http"):
                url_cache_file.write_text(raw_url, encoding="utf-8")

    if "action=exportSyncSnapshot" in raw_url:
        return raw_url
    sep = "&" if "?" in raw_url else "?"
    return f"{raw_url}{sep}action=exportSyncSnapshot"


def sync_from_gas():
    url = resolve_endpoint_url()
    print(f"⏳ 正在從 Google 雲端節點拉取最新資料...")
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read().decode("utf-8"))

    if not data.get("ok"):
        raise RuntimeError("GAS 同步端點回傳異常")

    # 1. 儲存原始 JSON 快照於 scripts/logs/（供後續步驟三 RAG 與統計模組讀取）
    log_dir = VAULT_DIR / "scripts" / "logs"
    log_dir.mkdir(parents=True, exist_ok=True)
    snapshot_path = log_dir / "cloud_infrastructure_snapshot.json"
    snapshot_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

    # 2. 產出或更新 Obsidian 雲端資源與錯題戰情節點筆記（支援三端透過 Dropbox 同步檢視）
    today = datetime.now().strftime("%Y-%m-%d")
    wiki_dir = VAULT_DIR / "wiki" / "sources"
    wiki_dir.mkdir(parents=True, exist_ok=True)
    node_md_path = wiki_dir / "google-ecosystem-sync-node.md"

    analytics = data.get("analytics", {})
    wrongs = data.get("pendingWrongs", [])
    drive_nodes = data.get("driveNodes", [])

    avg_rate = format_pct(analytics.get("avgScoreRate", "0%"))
    s1_rate = format_pct(analytics.get("s1Proficiency", "0%"))
    s2_rate = format_pct(analytics.get("s2Proficiency", "0%"))

    lines = [
        "---",
        'title: "Google 生態系與國考法規同步節點"',
        f"date: {today}",
        'summary: "自動同步自 iPAS 中級題庫試算表、NotebookLM 與綠色行動雲端資料夾之可追溯索引節點。"',
        "---",
        "",
        "# Google 生態系與國考法規同步節點",
        "",
        f"- **最後同步時間**：{data.get('syncedAt')}",
        f"- **題庫主控試算表**：[【iPAS淨零碳規劃管理師中級題庫】]({data.get('spreadsheetUrl')})",
        f"- **零幻覺研讀知識庫**：[【綠色行動】NotebookLM 知識庫]({data.get('notebookLmUrl')})",
        "",
        "## 一、 學習績效與國考達標戰情",
        f"- **累計完成測驗數**：{analytics.get('completedExams', 0)} 回",
        f"- **平均得分率**：{avg_rate}",
        f"- **考科一專精率**：{s1_rate}",
        f"- **考科二專精率**：{s2_rate}",
        f"- **待複習錯題數**：{analytics.get('pendingWrongs', len(wrongs))} 題",
        f"- **高頻失分熱點**：{analytics.get('hotSpots', '無')}",
        "",
        "## 二、 雲端法規與國考檔案可追溯清單 (條件 G)",
        "| 檔案名稱 | 最後更新 | 可追溯雲端連結 |",
        "| :--- | :--- | :--- |",
    ]
    for node in drive_nodes:
        lines.append(f"| {node.get('title')} | {node.get('updated')} | [開啟檔案]({node.get('url')}) |")

    lines.extend([
        "",
        f"## 三、 待複習國考錯題同步清單（共 {len(wrongs)} 題）",
    ])
    if not wrongs:
        lines.append("- 目前無待複習錯題。")
    else:
        for w in wrongs:
            lines.extend([
                f"### [{w['id']}] ({w['unit']}｜難度：{w.get('difficulty', '中級')}｜錯誤 {w['wrongCount']} 次)",
                f"- **題幹**：{w['question']}",
                f"- **選項**：(A) {w['options']['A']} ｜ (B) {w['options']['B']} ｜ (C) {w['options']['C']} ｜ (D) {w['options']['D']}",
                f"- **正確答案**：{w['answer']}（法規依據：{w['basis']}）",
                f"- **解析**：{w['explanation']}",
                ""
            ])

    node_md_path.write_text("\n".join(lines), encoding="utf-8")
    print(f"✅ 步驟一雲端節點同步完成！")
    print(f"📄 已儲存 JSON 快照：{snapshot_path}")
    print(f"📝 已更新 Obsidian 節點筆記：{node_md_path}（含 {len(wrongs)} 題待複習錯題與 {len(drive_nodes)} 份雲端檔案）")


if __name__ == "__main__":
    sync_from_gas()