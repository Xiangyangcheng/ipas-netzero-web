# -*- coding: utf-8 -*-
r"""
步驟二：作業系統層級代理與 Word 本機試題連動腳本 (word_exam_assistant.py)
功能：動態查詢 Google AI 可用模型清單，讀取 Word 題目並自動寫回「化繁為簡」推導與國考類題
"""
import os
import sys
import json
import urllib.request
import urllib.error
from pathlib import Path

VAULT_DIR = Path(r"C:\Users\xiang\Downloads\my-knowledge-base\my-knowledge-base")


def get_available_models(api_key):
    """向 Google API 查詢此金鑰目前可用的所有模型名稱，絕不猜測硬編碼"""
    url = f"https://generativelanguage.googleapis.com/v1beta/models?key={api_key}"
    try:
        req = urllib.request.Request(url)
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            models = []
            for m in data.get("models", []):
                if "generateContent" in m.get("supportedGenerationMethods", []):
                    name = m.get("name", "").replace("models/", "")
                    models.append(name)
            if models:
                flash_models = [m for m in models if "flash" in m.lower()]
                other_models = [m for m in models if "flash" not in m.lower()]
                return flash_models + other_models
    except Exception as e:
        print(f"⚠️ 無法自動獲取模型清單：{e}，將切換為預設備援清單")

    return [
        "gemini-3.0-flash",
        "gemini-3.1-flash-lite",
        "gemini-2.5-flash",
        "gemini-1.5-flash",
        "gemini-1.5-pro"
    ]


def call_gemini_api(api_key, prompt):
    print("🔍 正在偵測此 API 金鑰支援的最新模型...")
    candidate_models = get_available_models(api_key)
    print(f"📋 支援模型清單：{candidate_models[:4]}")

    last_err = None
    for model in candidate_models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.2,
                "maxOutputTokens": 1024
            }
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        try:
            print(f"⚡ 嘗試呼叫推論引擎 [{model}]...")
            with urllib.request.urlopen(req, timeout=30) as resp:
                res = json.loads(resp.read().decode("utf-8"))
                text = res["candidates"][0]["content"]["parts"][0]["text"]
                print(f"✅ 模型 [{model}] 解析成功！")
                return text
        except urllib.error.HTTPError as e:
            err_msg = e.read().decode("utf-8", errors="replace") if hasattr(e, 'read') else str(e)
            print(f"⚠️ 模型 [{model}] 回傳 HTTP {e.code}，嘗試下一個備援模型...")
            last_err = f"HTTP {e.code}: {err_msg[:200]}"
        except Exception as e:
            print(f"⚠️ 模型 [{model}] 例外：{e}，嘗試下一個備援模型...")
            last_err = str(e)

    raise RuntimeError(f"所有備援模型皆呼叫失敗。最後錯誤訊息：{last_err}")


def solve_and_append_word(doc_path, api_key):
    try:
        from docx import Document
        from docx.shared import Pt
    except ImportError:
        print("❌ 缺少 python-docx 套件，請先執行：python -m pip install python-docx")
        return

    doc_file = Path(doc_path)
    if not doc_file.exists():
        print(f"❌ 找不到指定的 Word 檔案：{doc_file}")
        return

    doc = Document(str(doc_file))
    paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
    full_text = "\n".join(paragraphs)
    print(f"📖 成功讀取 Word 題目（共 {len(paragraphs)} 個段落）")

    trimmed_text = full_text[:2500] if len(full_text) > 2500 else full_text

    prompt = f"""你是一位國家級 iPAS 淨零碳規劃管理師（中級）闈場命題顧問與輔考導師。
核心目標：「化繁為簡」，讓學習者清楚理解解題邏輯，絕不捏造資訊（條件 G）。

請分析以下 Word 試卷題目，並產出解析：
【題目內容】
{trimmed_text}

請嚴格依照以下結構輸出繁體中文解析：
1. 【核心考點定位】：標註對應 iPAS 考科（考科一/考科二）、法規或標準出處（如 ISO 14064-1、氣候變遷因應法、IPMVP）。
2. 【化繁為簡解題思路】：用最通俗易懂的白話與關鍵算式推導答案，直擊陷阱。
3. 【國考高頻類題延伸】：根據該題考點，衍生出一道同等難度的中級情境模擬題（含四選一選項與正確答案）。
"""

    analysis = call_gemini_api(api_key, prompt)

    doc.add_heading("【AI 學習助理】化繁為簡推導與國考延伸解析", level=1)
    for line in analysis.split("\n"):
        p = doc.add_paragraph(line)
        p.paragraph_format.space_after = Pt(4)

    doc.save(str(doc_file))
    print(f"🎉 解析已成功寫入 Word 文件：{doc_file}")


if __name__ == "__main__":
    print("=== AI 學習助理：Word 本機試題連動系統 ===")
    target = input("請輸入 Word 檔案路徑（可直接將 .docx 檔案拖曳進視窗）：").strip('"')
    key = os.environ.get("GEMINI_API_KEY", "")
    if not key:
        key = input("請輸入您的 Gemini API Key：").strip()
    if target:
        solve_and_append_word(target, key)
