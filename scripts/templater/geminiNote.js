// Templater 使用者腳本：依「筆記標題」自動生成完整國考筆記（使用 Gemini 與 Google 搜尋）
// 放置位置：Templater 設定中「使用者腳本資料夾」內，檔名須為 geminiNote.js
// 需要：scripts/gemini.key（只放 Gemini API 金鑰一行）與 scripts/筆記規格.md

async function geminiNote(tp) {
  const MODEL = "gemini-3.7-flash";            // 可改成 gemini-2.5-flash 等其他模型代號
  const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent";
  const KEY_PATH = "scripts/gemini.key";
  const SPEC_PATH = "scripts/筆記規格.md";

  const obs = tp.obsidian || {};
  const app = tp.app || window.app;
  const say = (msg, ms) => {
    try { return new obs.Notice(msg, ms); } catch (e) { console.log(msg); }
  };

  const keyword = tp.file.title.trim();
  if (!keyword) { say("筆記標題是空白，請先把標題改成關鍵字"); return ""; }

  let key, spec;
  try {
    key = (await app.vault.adapter.read(KEY_PATH)).trim();
  } catch (e) {
    say("找不到 scripts/gemini.key，請先建立並貼上 Gemini API 金鑰", 8000);
    return "";
  }
  try {
    spec = await app.vault.adapter.read(SPEC_PATH);
  } catch (e) {
    say("找不到 scripts/筆記規格.md，請先放入規格檔", 8000);
    return "";
  }

  const system =
    spec +
    "\n\n---\n本次任務：只生成「單篇新筆記」，不處理合併、衝突標記與首頁維護章節。" +
    "必須先使用 Google 搜尋查證最新官方資料。" +
    "最終成品必須放在 <成品> 與 </成品> 之間，標籤之外不得有任何文字；" +
    "成品第一行必須是三條短橫線開頭的屬性區。";
  const userMsg =
    "關鍵字：" + keyword + "\n今天日期：" + tp.date.now("YYYY-MM-DD") +
    "\n請先搜尋最新官方資料，再依規格產出完整筆記。";

  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: userMsg }] }],
    tools: [{ google_search: {} }],
    generationConfig: { maxOutputTokens: 30000 },
  };

  async function call() {
    const headers = { "content-type": "application/json", "x-goog-api-key": key };
    if (obs.requestUrl) {
      const r = await obs.requestUrl({
        url: ENDPOINT, method: "POST", headers, body: JSON.stringify(body), throw: false,
      });
      return { status: r.status, text: String(r.text) };
    }
    const r = await fetch(ENDPOINT, { method: "POST", headers, body: JSON.stringify(body) });
    return { status: r.status, text: await r.text() };
  }

  say("正在搜尋並生成「" + keyword + "」，約需 1 至 3 分鐘，請勿關閉", 15000);

  let data;
  try {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const r = await call();
      if (r.status === 429 || r.status >= 500) {
        if (attempt < 3) {
          say("伺服器忙碌，第 " + attempt + " 次重試中…", 6000);
          await new Promise((res) => setTimeout(res, 8000 * attempt));
          continue;
        }
      }
      if (r.status >= 300) throw new Error("介面回應 " + r.status + "：" + r.text.slice(0, 300));
      data = JSON.parse(r.text);
      break;
    }
  } catch (e) {
    console.error(e);
    say("生成失敗：" + e.message, 12000);
    return "";
  }

  const cand = data && data.candidates && data.candidates[0];
  if (!cand || !cand.content) {
    const why = data && data.promptFeedback ? JSON.stringify(data.promptFeedback) : "沒有回傳內容";
    say("生成失敗：" + why, 12000);
    return "";
  }

  const text = (cand.content.parts || [])
    .filter((p) => typeof p.text === "string" && !p.thought)
    .map((p) => p.text)
    .join("\n");
  const m = text.match(/<成品>([\s\S]*?)<\/成品>/);
  let note = (m ? m[1] : text).trim();
  note = note.replace(/^```(?:markdown|md)?\n/, "").replace(/\n```$/, "").trim();

  if (!note.startsWith("---")) {
    say("生成結果格式不符，請重新執行一次", 10000);
    console.log(text);
    return "";
  }
  if (cand.finishReason === "MAX_TOKENS") {
    say("內容過長被截斷，請重新執行一次", 10000);
  }

  // 英文字母檢查（排除屬性區、網址與必要的語法標記）
  const bodyText = note
    .replace(/^---[\s\S]*?---/, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\[!(info|success|warning)\]-?/g, "")
    .replace(/[（(][A-D][）)]/g, "");
  if (/[A-Za-z]/.test(bodyText)) {
    say("內文偵測到英文字母，請檢查是否符合「全繁體中文」規定", 10000);
  } else {
    say("「" + keyword + "」生成完成", 5000);
  }
  return note + "\n";
}

module.exports = geminiNote;
