import datetime
import json
import os
import urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

from google.oauth2.service_account import Credentials
from googleapiclient.discovery import build

TZ = ZoneInfo("Asia/Taipei")
REPO_DIR = Path.home() / "vault"
SCHEDULE_FILE = REPO_DIR / "03_Mock_Exams" / "exam_schedule_2027.json"
COUNTDOWN_STATE_FILE = REPO_DIR / "03_Mock_Exams" / "countdown_state.json"

# 預設 2027 行事曆範本（角色 D 週一查詢官網後會自動更新此 JSON 檔）
DEFAULT_SCHEDULE = {
    "calendar_id": os.environ.get("GOOGLE_CALENDAR_ID", "primary"),
    "exams": {
        "IPAS_中級": {
            "報名日期": "2027-03-01",
            "截止日期": "2027-04-15",
            "考試日期": "2027-05-15"
        },
        "IPMVP": {
            "報名日期": "2027-04-01",
            "截止日期": "2027-05-10",
            "考試日期": "2027-06-12"
        }
    }
}


def get_calendar_service():
    sa_path = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS", str(Path.home() / ".gcp_sa.json"))
    scopes = ["https://www.googleapis.com/auth/calendar"]
    creds = Credentials.from_service_account_file(sa_path, scopes=scopes)
    return build("calendar", "v3", credentials=creds)


def evaluate_alert_level(days_left: int) -> dict:
    """依據距離天數判定紅、黃、綠等級與動態出題規格。"""
    if days_left <= 7:
        return {
            "level": "RED",
            "label": "紅色",
            "hex_color": "#FF0000",
            "calendar_color_id": "11",  # Tomato 紅
            "total_questions": 50,
            "split_papers": True,       # 分為 A、B 卷各 25 題頁面
            "questions_per_page": 25,
            "passing_score": 80
        }
    elif days_left <= 14:
        return {
            "level": "YELLOW",
            "label": "黃色",
            "hex_color": "#E6B800",
            "calendar_color_id": "5",   # Banana 黃
            "total_questions": 25,
            "split_papers": False,
            "questions_per_page": 25,
            "passing_score": 80
        }
    else:
        return {
            "level": "GREEN",
            "label": "綠色",
            "hex_color": "#00B050",
            "calendar_color_id": "10",  # Basil 綠
            "total_questions": 15,
            "split_papers": False,
            "questions_per_page": 15,
            "passing_score": 80
        }


def upsert_calendar_event(service, calendar_id: str, summary: str, date_str: str, color_id: str, desc: str):
    """新增或更新全天日曆事件並套用紅黃綠顏色。"""
    target_date = datetime.date.fromisoformat(date_str)
    next_date = target_date + datetime.timedelta(days=1)

    # 搜尋是否已存在同名事件
    events_result = service.events().list(
        calendarId=calendar_id,
        q=summary,
        singleEvents=True
    ).execute()
    items = events_result.get("items", [])

    event_body = {
        "summary": summary,
        "description": desc,
        "colorId": color_id,
        "start": {"date": target_date.isoformat()},
        "end": {"date": next_date.isoformat()},
    }

    if items:
        event_id = items[0]["id"]
        service.events().update(calendarId=calendar_id, eventId=event_id, body=event_body).execute()
        action = "已更新"
    else:
        service.events().insert(calendarId=calendar_id, body=event_body).execute()
        action = "已建立"
    print(f"📅 [{action}] {summary} ({date_str}) -> colorId={color_id}")


def push_to_gas(payload: dict):
    """將最新倒數天數、紅黃綠字體與題數規格推送給線上測驗網頁 (GAS)。"""
    gas_url = os.environ.get("GAS_WEBHOOK_URL", "").strip()
    if not gas_url or "您的部署ID" in gas_url or "google.com" in gas_url:
        print("ℹ️ 尚未設定有效 GAS_WEBHOOK_URL，略過雲端網頁同步（已存於本地 JSON）。")
        return

    req = urllib.request.Request(
        gas_url,
        data=json.dumps({"action": "update_countdown", "data": payload}).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            print(f"🌐 GAS 測驗網頁同步完成：{resp.read().decode('utf-8', 'replace')}")
    except Exception as e:
        print(f"⚠️ GAS 同步失敗：{e}")


def main():
    SCHEDULE_FILE.parent.mkdir(parents=True, exist_ok=True)
    if not SCHEDULE_FILE.exists():
        SCHEDULE_FILE.write_text(json.dumps(DEFAULT_SCHEDULE, ensure_ascii=False, indent=2), encoding="utf-8")

    schedule_data = json.loads(SCHEDULE_FILE.read_text(encoding="utf-8"))
    calendar_id = os.environ.get("GOOGLE_CALENDAR_ID") or schedule_data.get("calendar_id", "primary")
    today = datetime.datetime.now(TZ).date()

    web_countdown_state = {"updated_at": today.isoformat(), "exams": {}}

    try:
        service = get_calendar_service()
    except Exception as e:
        print(f"⚠️ 無法初始化 Google Calendar 服務 (略過雲端日曆同步或採用離線模式): {e}")
        service = None

    for exam_name, milestones in schedule_data.get("exams", {}).items():
        for milestone_type, date_str in milestones.items():
            target_date = datetime.date.fromisoformat(date_str)
            days_left = (target_date - today).days
            alert = evaluate_alert_level(days_left)

            summary = f"【{exam_name}】{milestone_type}（剩餘 {days_left} 天｜{alert['label']}燈）"
            desc = (
                f"證照項目：{exam_name}\n"
                f"重要節點：{milestone_type} ({date_str})\n"
                f"距離天數：{days_left} 天（警戒狀態：{alert['label']}）"
            )
            
            if service:
                try:
                    upsert_calendar_event(
                        service, calendar_id, summary, date_str, alert["calendar_color_id"], desc
                    )
                except Exception as ce:
                    print(f"⚠️ 寫入日曆失敗 ({summary}): {ce}")

            # 若為「考試日期」，計算測驗網頁右上角顯示與動態出題規模
            if milestone_type == "考試日期":
                web_countdown_state["exams"][exam_name] = {
                    "exam_date": date_str,
                    "days_left": days_left,
                    "display_text": f"距離考試日期 {max(0, days_left)} 天",
                    "font_color": alert["hex_color"],
                    "alert_level": alert["level"],
                    "total_questions": alert["total_questions"],
                    "split_papers": alert["split_papers"],
                    "questions_per_page": alert["questions_per_page"],
                    "passing_score": alert["passing_score"]
                }

    COUNTDOWN_STATE_FILE.write_text(
        json.dumps(web_countdown_state, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    push_to_gas(web_countdown_state)
    print(f"✅ 倒數狀態與動態題數配置已成功寫入：{COUNTDOWN_STATE_FILE}")


if __name__ == "__main__":
    main()
