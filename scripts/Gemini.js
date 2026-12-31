// _System/Scripts/gemini.js - Gemini API 核心模組
// 使用方式: 在 Templater 中 const gemini = await cJS().include 那種，改用自訂函數

/**
 * 呼叫 Gemini API 生成內容
 * @param {string} apiKey - Gemini API Key
 * @param {string} model - 模型名稱，預設 gemini-1.5-flash / 2.0-flash
 * @param {string} prompt - 完整提示詞
 * @param {number} maxTokens - 最大輸出
 * @returns {string} 生成的文字
 */
async function callGemini(apiKey, model, prompt, maxTokens = 8192) {
    if (!apiKey) throw new Error("未設定 Gemini API Key，請在 Dataview 或設定檔中設定");
    
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    
    const body = {
        "contents": [{
            "role": "user",
            "parts": [{"text": prompt}]
        }],
        "generationConfig": {
            "temperature": 0.3,
            "topP": 0.9,
            "maxOutputTokens": maxTokens,
        },
        "safetySettings": [
            {"category": "HARM_CATEGORY_DANGEROUS_CONTENT", "threshold": "BLOCK_NONE"}
        ]
    };

    const res = await fetch(url, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(body)
    });

    if (!res.ok) {
        const txt = await res.text();
        throw new Error(`Gemini API 錯誤 ${res.status}: ${txt}`);
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Gemini 回應為空: " + JSON.stringify(data).slice(0,500));
    return text;
}

module.exports = callGemini;
