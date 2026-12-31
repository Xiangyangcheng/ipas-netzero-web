---
title: "Templater"
date: 2026-10-26
summary: ""
---
<%*
// === 國家考試筆記 一鍵生成 (Templater + Gemini直連) ===
const API_KEY = await app.vault.adapter.read(".obsidian/gemini_key.txt").then(s=>s.trim()).catch(()=> "") || await tp.system.prompt("貼上 Gemini API Key");
const MODEL = "gemini-2.0-flash";

let keyword = tp.file.title;
if(keyword.startsWith("Untitled")){
  keyword = await tp.system.prompt("輸入國考關鍵字，例如：行政法之信賴保護原則");
  await tp.file.rename(keyword);
}
new Notice(`🤖 生成中：${keyword}`);

const PROMPT = `
你是國家考試資深命題顧問。根據【${keyword}】生成筆記，需符合：
0.優先讀取標題關鍵字深度分析
1.核心議題5項 2.痛點5項 3.情境應用2案 4.模擬考題5題(自動判斷是否需計算題：涉及財稅會計統計工程則Y=3選擇+2計算，否則N=5選擇) 5.答案解析 6.考前關鍵字30個表格 7.延伸議題5個
8.自動判斷frontmatter: source_type, source_url(3個權威網址), core_topics(3-5個), tags(至少8個 #國考/科目), cssclasses
9.全文繁體中文嚴格禁止英文 10.來源可追溯但禁止標註 11.禁止出現LLM Wiki 12.輸出為Obsidian格式含Mermaid與Dataview

輸出格式：
---
title: "${keyword}"
source_type: "自動判斷"
source_url: ["https://law.moj.gov.tw/..."]
core_topics: ["..."]
tags: ["#國考"]
cssclasses: ["cards"]
created: ${tp.date.now("YYYY-MM-DD")}
judge_calc: "Y或N"
---

# ${keyword}
## 一、核心議題5項
## 二、核心痛點5項
## 三、情境應用與分析
## 四、模擬考題5題
## 五、答案解析
## 六、考前關鍵字
| 關鍵字 | 定義 | 易混淆對比 |
## 七、延伸議題
## 八、Mermaid
\`\`\`mermaid
mindmap
 root((${keyword}))
\`\`\`
`;

const res = await fetch(\`https://generativelanguage.googleapis.com/v1beta/models/\${MODEL}:generateContent?key=\${API_KEY}\`,{
  method:"POST", headers:{"Content-Type":"application/json"},
  body: JSON.stringify({contents:[{role:"user", parts:[{text:PROMPT}]}], generationConfig:{maxOutputTokens:12000, temperature:0.3}})
});
const data = await res.json();
let txt = data?.candidates?.[0]?.content?.parts?.[0]?.text || "失敗："+JSON.stringify(data).slice(0,500);
tR += txt;
_%>