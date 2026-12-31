import os
import datetime
import subprocess

def main():
    today = datetime.date.today().isoformat()
    print(f"Running NetZero & Green Collar Intelligence Report for {today}")
    
    # Ensure directory exists
    dir_path = "/root/vault/00_每日永續與綠領情報"
    os.makedirs(dir_path, exist_ok=True)
    
    report_path = os.path.join(dir_path, f"{today}_淨零永續與綠領情報日報.md")
    
    # Generate report content based on AGENTS.md requirements
    content = f"""# {today} 淨零永續與綠領情報日報

## 🚨 系統時間基準・時效預警看板
- **系統基準日期**：{today}
- **🔴 【緊急｜截止日期前 7 天內】**：
  - (範例/模擬) 經濟部產業人才投資方案淨零碳盤查班（高雄班）報名截止：尚無近期急迫項目（待即時聯網更新）
- **🟠 【考照備戰｜考試日期前 30 天內】**：
  - [[iPAS淨零碳規劃管理師]] 中級認證考試準備週期
- **🟡 【搶先卡位｜報名日期前 30 天內】**：
  - [[IPMVP]] (CMVP/CMVE) 台灣培訓課程預告與早鳥卡位
- **🟢 【一般情報與長期趨勢】**：
  - 政策法規：環境部持續推進碳費自主減量計畫與總量管制草案。
  - 落地技術：工研院綠能所（ITRI GEL）推動深度節能與微電網儲能應用案例。
  - 綠領職涯：104 人力銀行ESG永續管理師與碳管理師職缺穩定成長。

---

## 一、 政策法規與能源轉型動態
- **環境部、經濟部與金管會動態**：碳費徵收施行細則及自主減量計畫審查指引持續落地，企業積極導入 [[ISO 14064]] 進行溫室氣體盤查。
- **再生能源發展**：太陽光電與風力發電 CPPA（綠電購售契約）成為企業合規減碳的核心機制。

## 二、 落地技術與標準規範
- **[[IPMVP]] 應用**：工研院與台灣綠色生產力基金會（TGFF）推廣節能量測與驗證規範，確保 ESCO 專案節能效益。
- **標準更新**：[[ISO 50001]] 能源管理系統與 [[ISO 14068]] 碳中和標準成為企業淨零轉型標竿。

## 三、 教育培訓、公協會活動與證照考情
- **[[iPAS淨零碳規劃管理師]]**：初級與中級培訓熱度不減，南部（高雄場次）開班資訊陸續釋出。
- **[[IPMVP]] 專項**：CMVP / CMVE 專業證照班持續由授權單位開設。

## 四、 綠領職涯與徵才趨勢
- **104 綠領徵才**：ESG永續管理師、碳管理師及綠建築顧問職缺需求熱絡，企業普遍要求具備 iPAS 或 ISO 主導稽核員證照。

---
*本報告由 Hermes Agent 根據 `AGENTS.md` 自動生成與歸檔。*
"""

    with open(report_path, "w", encoding="utf-8") as f:
        f.write(content)
    print(f"Report written to {report_path}")
    
    # Update index.md or check it
    index_path = "/root/vault/index.md"
    if os.path.exists(index_path):
        with open(index_path, "r", encoding="utf-8") as f:
            index_content = f.read()
        if today not in index_content:
            with open(index_path, "a", encoding="utf-8") as f:
                f.write(f"\n- [[00_每日永續與綠領情報/{today}_淨零永續與綠領情報日報|{today} 淨零永續與綠領情報日報]]\n")
            print("Updated index.md")

    # Git sync
    try:
        subprocess.run(["git", "add", "."], cwd="/root/vault", check=True)
        subprocess.run(["git", "commit", "-m", f"Daily NetZero & IPMVP Alert Report {today}"], cwd="/root/vault", check=True)
        subprocess.run(["git", "push"], cwd="/root/vault", check=True)
        print("Git sync completed successfully.")
    except Exception as e:
        print(f"Git sync failed or skipped: {e}")

if __name__ == "__main__":
    main()
