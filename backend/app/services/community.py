"""Anonymous weekly counts for the learning game. No individual scores leave the API."""
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session
from ..models.database import ClassRecord, SessionRecord, SessionEventRecord

IST = timezone(timedelta(hours=5, minutes=30))
ACTIVITIES = {
    "kitchen_food_scraps_bin", "kitchen_overcooking", "plastic_single_use_bottles",
    "plastic_bags_mixed", "water_running_taps", "power_standby", "waste_mixed_wet_dry",
    "waste_burning_leaves_garbage", "waste_ewaste_bin",
}


def weekly_board(db: Session, session_id: str, now=None):
    today = (now or datetime.now(IST)).astimezone(IST)
    monday = (today - timedelta(days=today.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
    start = monday.astimezone(timezone.utc).replace(tzinfo=None)
    member = (db.query(SessionRecord).join(ClassRecord, ClassRecord.class_code == SessionRecord.class_code)
              .filter(SessionRecord.session_id == session_id, SessionRecord.role == "student",
                      SessionRecord.age_band.isnot(None), SessionRecord.age_band != "under_13").first())
    scores = [0, 0]
    seen = set()
    players = set()
    events = (db.query(SessionRecord.id, SessionEventRecord)
              .join(SessionEventRecord, SessionRecord.session_id == SessionEventRecord.session_id)
              .filter(SessionEventRecord.event_type == "sim_pledge",
                      SessionEventRecord.ts >= start, SessionEventRecord.ts < start + timedelta(days=7))
              .order_by(SessionEventRecord.id).yield_per(500))
    for player, event in events:
        data = event.payload
        activity = data.get("simId") if isinstance(data, dict) else None
        if not isinstance(activity, str) or activity not in ACTIVITIES or (player, activity) in seen:
            continue
        seen.add((player, activity))
        players.add(player)
        if member and data.get("scoreClass") == member.class_code:
            scores[player % 2] += 1
    return {
        "week": monday.date().isoformat(), "participants": len(players), "pledges": len(seen),
        "teams": scores if member else None, "team": member.id % 2 if member else None,
    }
