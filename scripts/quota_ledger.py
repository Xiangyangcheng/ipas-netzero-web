#!/usr/bin/env python3
from __future__ import annotations
import fcntl, json, os, sys
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(os.getenv("HERMES_REPO_ROOT", Path.cwd())).resolve()
LEDGER_FILE = ROOT / "state" / "central_quota_ledger.json"
DAILY_CAP = int(os.getenv("HERMES_MAX_DAILY_CALLS", "20"))
RESERVED_CAP = int(os.getenv("HERMES_RESERVED_CALLS", "4"))

def taipei_today() -> str:
    tz_tw = timezone(timedelta(hours=8))
    return datetime.now(tz_tw).strftime("%Y-%m-%d")

def try_consume(role: str, calls: int = 1, emergency: bool = False) -> int:
    LEDGER_FILE.parent.mkdir(parents=True, exist_ok=True)
    today = taipei_today()
    usable_limit = DAILY_CAP if emergency else max(0, DAILY_CAP - RESERVED_CAP)

    with open(LEDGER_FILE, "a+", encoding="utf-8") as fp:
        fcntl.flock(fp.fileno(), fcntl.LOCK_EX)
        fp.seek(0)
        raw = fp.read().strip()
        data = json.loads(raw) if raw else {}

        if data.get("date_taipei") != today:
            data = {"date_taipei": today, "used": 0, "cap": DAILY_CAP, "reserved": RESERVED_CAP, "history": []}

        used = int(data.get("used", 0))
        if used + calls > usable_limit:
            print(f"[QUOTA_DEFERRED] 額度不足！今日已用 {used}/{usable_limit}（總上限 {DAILY_CAP}，緊急保留 {RESERVED_CAP}），角色 {role} 延後執行。")
            return 2  # Exit 2 代表 quota_deferred（非系統崩潰，不應重試）

        data["used"] = used + calls
        data["history"].append({
            "ts_utc": datetime.now(timezone.utc).isoformat(),
            "role": role,
            "calls": calls,
            "emergency": emergency,
            "remaining_regular": max(0, (DAILY_CAP - RESERVED_CAP) - data["used"]),
        })
        fp.seek(0)
        fp.truncate()
        fp.write(json.dumps(data, ensure_ascii=False, indent=2))
        fp.flush()

    print(f"[QUOTA_APPROVED] 角色={role} 扣額 {calls} 次 | 今日累計={data['used']}/{usable_limit} (總上限 {DAILY_CAP})")
    return 0

if __name__ == "__main__":
    role_arg = sys.argv[1] if len(sys.argv) > 1 else "unknown"
    is_emg = "--emergency" in sys.argv
    sys.exit(try_consume(role=role_arg, calls=1, emergency=is_emg))
