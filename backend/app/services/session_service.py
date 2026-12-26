import csv
import hashlib
import io
import json
import secrets
import string
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List
from sqlalchemy.orm import Session
from sqlalchemy import func
from fastapi import HTTPException, status
from ..models.database import (
    GameSessionRecord,
    SessionRecord,
    SessionEventRecord,
    QuizAttemptRecord,
    ClassRecord
)
from ..models.schemas import (
    SessionCreateRequest,
    SessionResponse,
    StatsResponse,
    SessionInitRequest,
    SessionInitResponse,
    SessionEventCreate,
    SessionEventResponse,
    QuizAttemptCreate,
    QuizAttemptResponse,
    SessionSummaryResponse,
    ClassCreateRequest,
    ClassCreateResponse,
    ClassValidateResponse,
    ClassDashboardResponse,
    SessionProfileRequest,
    SessionProfileResponse,
    OverviewResponse,
    MistakesOverviewResponse,
)


def generate_class_code() -> str:
    """Generate a clean, unambiguous 6-character uppercase class code."""
    chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "".join(secrets.choice(chars) for _ in range(6))


# ==========================================
# 1. NEW SESSION ENDPOINTS (Task P3-02)
# ==========================================

def init_or_get_session(db: Session, req: SessionInitRequest) -> SessionInitResponse:
    sid = req.session_id or f"wes_{secrets.token_hex(8)}"
    existing = db.query(SessionRecord).filter(SessionRecord.session_id == sid).first()

    code = req.class_code.strip().upper() if req.class_code else None
    if code:
        # Validate class code if supplied
        cls = db.query(ClassRecord).filter(ClassRecord.class_code == code).first()
        if not cls:
            code = None  # Friendly fallback: continue playing without invalid code

    if existing:
        if code and not existing.class_code:
            existing.class_code = code
            db.commit()
        return SessionInitResponse(status="exists", session_id=existing.session_id, class_code=existing.class_code)

    record = SessionRecord(
        session_id=sid,
        class_code=code,
        scenario=req.scenario,
        role="student" if code and req.student_age_band else None,
        age_band=req.student_age_band if code else None,
        device_class=req.device_class,
        quality_tier=req.quality_tier
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return SessionInitResponse(status="created", session_id=record.session_id, class_code=record.class_code)


def add_session_event(db: Session, session_id: str, req: SessionEventCreate) -> SessionEventResponse:
    # Ensure session exists or auto-register
    session = db.query(SessionRecord).filter(SessionRecord.session_id == session_id).first()
    if not session:
        session = SessionRecord(session_id=session_id)
        db.add(session)
        db.commit()

    ts_val = datetime.now(timezone.utc)
    if req.ts:
        if isinstance(req.ts, datetime):
            ts_val = req.ts
        elif isinstance(req.ts, str):
            try:
                ts_val = datetime.fromisoformat(req.ts.replace("Z", "+00:00"))
            except Exception:
                pass

    payload = dict(req.payload)
    if req.event_type == "sim_pledge":
        # Capture membership at receipt so changing class cannot move old points.
        ts_val = datetime.now(timezone.utc)
        payload.pop("scoreClass", None)
        if session.role == "student" and session.age_band in ("13_17", "18_24", "25_plus") and session.class_code:
            if db.query(ClassRecord.id).filter_by(class_code=session.class_code).first():
                payload["scoreClass"] = session.class_code

    event = SessionEventRecord(
        session_id=session_id,
        event_type=req.event_type,
        payload_json=json.dumps(payload),
        ts=ts_val
    )
    db.add(event)

    # Update session top-level denormalized fields if applicable
    if req.event_type == "choice_made":
        choice = req.payload.get("choice")
        if choice and not session.first_choice:
            session.first_choice = choice
    elif req.event_type == "season_completed":
        if "rank" in req.payload:
            session.rank = str(req.payload["rank"])
        if "net_balance" in req.payload:
            try:
                session.net_balance = int(req.payload["net_balance"])
            except Exception:
                pass
        if "duration_sec" in req.payload:
            try:
                session.session_duration_sec = float(req.payload["duration_sec"])
            except Exception:
                pass

    db.commit()
    db.refresh(event)

    return SessionEventResponse(status="recorded", event_id=event.id, session_id=session_id)


def record_quiz_attempt(db: Session, session_id: str, req: QuizAttemptCreate) -> QuizAttemptResponse:
    if req.score > req.total:
        raise HTTPException(status_code=422, detail="Score exceeds question count")
    session = db.query(SessionRecord).filter(SessionRecord.session_id == session_id).first()
    if not session:
        session = SessionRecord(session_id=session_id)
        db.add(session)
        db.commit()

    attempt = QuizAttemptRecord(
        session_id=session_id,
        stage=req.stage,
        score=req.score,
        total=req.total,
        duration_ms=req.duration_ms,
        answers_json=json.dumps(req.answers)
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)

    return QuizAttemptResponse(
        status="recorded",
        attempt_id=attempt.id,
        session_id=session_id,
        stage=attempt.stage,
        score=attempt.score,
        total=attempt.total
    )


def get_session_summary(db: Session, session_id: str) -> SessionSummaryResponse:
    session = db.query(SessionRecord).filter(SessionRecord.session_id == session_id).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Session {session_id} not found")

    events = db.query(SessionEventRecord).filter(SessionEventRecord.session_id == session_id).order_by(SessionEventRecord.ts.asc()).all()
    alternatives = []
    first_choice = session.first_choice

    for ev in events:
        if ev.event_type == "choice_made":
            c = ev.payload.get("choice")
            if c:
                if not first_choice:
                    first_choice = c
                if c not in ["burn"]:
                    alternatives.append(c)

    # Unique alternatives
    alternatives_tried = list(dict.fromkeys(alternatives))

    # Quiz scores
    pre_attempt = db.query(QuizAttemptRecord).filter(QuizAttemptRecord.session_id == session_id, QuizAttemptRecord.stage == "pre").first()
    post_attempt = db.query(QuizAttemptRecord).filter(QuizAttemptRecord.session_id == session_id, QuizAttemptRecord.stage == "post").first()

    pre_score = pre_attempt.score if pre_attempt else None
    post_score = post_attempt.score if post_attempt else None
    quiz_delta = (post_score - pre_score) if (pre_score is not None and post_score is not None) else None

    return SessionSummaryResponse(
        session_id=session.session_id,
        class_code=session.class_code,
        scenario=session.scenario,
        first_choice=first_choice,
        alternatives_tried=alternatives_tried,
        pre_score=pre_score,
        post_score=post_score,
        quiz_delta=quiz_delta,
        rank=session.rank,
        net_balance=session.net_balance,
        duration_sec=session.session_duration_sec,
        events_count=len(events)
    )


# ==========================================
# 2. CLASS CODE & TEACHER DASHBOARD (Tasks P3-04 & P3-05)
# ==========================================

def create_class(db: Session, req: ClassCreateRequest) -> ClassCreateResponse:
    # Generate unique code
    code = generate_class_code()
    while db.query(ClassRecord).filter(ClassRecord.class_code == code).first():
        code = generate_class_code()

    teacher_token = secrets.token_urlsafe(32)
    cls = ClassRecord(
        class_code=code,
        name=req.name.strip(),
        teacher_token=teacher_token
    )
    db.add(cls)
    db.commit()
    db.refresh(cls)

    return ClassCreateResponse(
        class_code=cls.class_code,
        name=cls.name,
        teacher_token=cls.teacher_token,
        manage_url=f"/teacher?code={cls.class_code}&token={cls.teacher_token}"
    )


def validate_class(db: Session, code: str) -> ClassValidateResponse:
    clean_code = code.strip().upper()
    cls = db.query(ClassRecord).filter(ClassRecord.class_code == clean_code).first()
    if not cls:
        return ClassValidateResponse(valid=False, class_code=clean_code, name=None)
    return ClassValidateResponse(valid=True, class_code=cls.class_code, name=cls.name)


def _class_scores(db: Session, session_ids):
    # A retry should not give a student extra weight in the dashboard or CSV.
    rows = db.query(QuizAttemptRecord.session_id, QuizAttemptRecord.stage, QuizAttemptRecord.score).filter(
        QuizAttemptRecord.session_id.in_(session_ids)
    ).order_by(QuizAttemptRecord.id)
    pre, post = {}, {}
    for sid, stage, score in rows:
        (pre if stage == "pre" else post)[sid] = score
    return pre, post


def get_class_dashboard(db: Session, class_code: str, token: str) -> ClassDashboardResponse:
    code = class_code.strip().upper()
    cls = db.query(ClassRecord).filter(ClassRecord.class_code == code).first()
    if not cls:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found")
    if cls.teacher_token != token:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid teacher management token")

    sessions = db.query(SessionRecord).filter(SessionRecord.class_code == code).all()
    total_players = len(sessions)

    if total_players == 0:
        return ClassDashboardResponse(
            class_code=code,
            name=cls.name,
            total_players=0,
            first_choice_burn_count=0,
            first_choice_burn_percentage=0.0,
            alternatives_tried_counts={},
            avg_quiz_pre=0.0,
            avg_quiz_post=0.0,
            avg_quiz_delta=0.0,
            rank_distribution={"S": 0, "A": 0, "B": 0, "C": 0},
            avg_session_time_sec=0.0
        )

    burn_count = sum(1 for s in sessions if s.first_choice == "burn")
    burn_pct = round((burn_count / total_players) * 100, 1) if total_players > 0 else 0.0

    session_ids = [s.session_id for s in sessions]
    events = db.query(SessionEventRecord).filter(SessionEventRecord.session_id.in_(session_ids)).all()

    alts_count: Dict[str, int] = {}
    for ev in events:
        if ev.event_type == "choice_made":
            ch = ev.payload.get("choice")
            if ch and ch != "burn":
                alts_count[ch] = alts_count.get(ch, 0) + 1

    # Compare only players who completed both checks, once per session.
    pre, post = _class_scores(db, session_ids)
    paired = pre.keys() & post.keys()
    avg_pre = round(sum(pre.values()) / len(pre), 2) if pre else 0.0
    avg_post = round(sum(post.values()) / len(post), 2) if post else 0.0
    avg_delta = round(sum(post[sid] - pre[sid] for sid in paired) / len(paired), 2) if paired else 0.0

    # Rank distribution
    ranks = {"S": 0, "A": 0, "B": 0, "C": 0}
    for s in sessions:
        if s.rank in ranks:
            ranks[s.rank] += 1
        elif s.rank:
            ranks[s.rank] = ranks.get(s.rank, 0) + 1

    # Duration average
    durations = [s.session_duration_sec for s in sessions if s.session_duration_sec > 0]
    avg_duration = round(sum(durations) / len(durations), 1) if durations else 0.0

    # Role & age_band breakdown
    role_counts: Dict[str, int] = {}
    age_band_counts: Dict[str, int] = {}
    for s in sessions:
        r_key = s.role or "unspecified"
        a_key = s.age_band or "unspecified"
        role_counts[r_key] = role_counts.get(r_key, 0) + 1
        age_band_counts[a_key] = age_band_counts.get(a_key, 0) + 1

    return ClassDashboardResponse(
        class_code=code,
        name=cls.name,
        total_players=total_players,
        first_choice_burn_count=burn_count,
        first_choice_burn_percentage=burn_pct,
        alternatives_tried_counts=alts_count,
        quiz_pairs=len(paired), quiz_pre_count=len(pre), quiz_post_count=len(post),
        avg_quiz_pre=avg_pre,
        avg_quiz_post=avg_post,
        avg_quiz_delta=avg_delta,
        rank_distribution=ranks,
        avg_session_time_sec=avg_duration,
        role_counts=role_counts,
        age_band_counts=age_band_counts
    )


def export_class_csv(db: Session, class_code: str, token: str) -> str:
    code = class_code.strip().upper()
    cls = db.query(ClassRecord).filter(ClassRecord.class_code == code).first()
    if not cls:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found")
    if cls.teacher_token != token:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid teacher management token")

    sessions = db.query(SessionRecord).filter(SessionRecord.class_code == code).all()
    session_ids = [s.session_id for s in sessions]

    pre_map, post_map = _class_scores(db, session_ids)

    output = io.StringIO()
    writer = csv.writer(output)

    # Header (Notice: Strictly no personal names or emails per S12 privacy rule)
    writer.writerow([
        "Session ID",
        "Created At",
        "First Choice",
        "Rank",
        "Net Balance (Rupees)",
        "Pre-Quiz Score (out of 5)",
        "Post-Quiz Score (out of 5)",
        "Quiz Score Delta",
        "Duration (seconds)",
        "Device Class",
        "Quality Tier",
        "Role",
        "Age Band"
    ])

    for s in sessions:
        pre_s = pre_map.get(s.session_id, "")
        post_s = post_map.get(s.session_id, "")
        delta = (post_s - pre_s) if (isinstance(pre_s, int) and isinstance(post_s, int)) else ""
        writer.writerow([
            s.session_id,
            s.created_at.isoformat() if s.created_at else "",
            s.first_choice or "none",
            s.rank or "none",
            s.net_balance,
            pre_s,
            post_s,
            delta,
            round(s.session_duration_sec, 1),
            s.device_class,
            s.quality_tier,
            s.role or "unspecified",
            s.age_band or "unspecified"
        ])

    return output.getvalue()


# ==========================================
# 3. LEGACY ADAPTERS (Maintained for existing frontend)
# ==========================================

def save_game_session(db: Session, req: SessionCreateRequest) -> SessionResponse:
    ts_val = datetime.now(timezone.utc)
    if req.ts:
        if isinstance(req.ts, datetime):
            ts_val = req.ts
        elif isinstance(req.ts, str):
            try:
                ts_val = datetime.fromisoformat(req.ts.replace("Z", "+00:00"))
            except Exception:
                pass

    record = GameSessionRecord(
        session_id=req.session_id,
        scenario=req.scenario,
        choice=req.choice,
        smoke_index=req.smoke_index,
        quiz_pre_json=json.dumps(req.quiz_pre),
        quiz_post_json=json.dumps(req.quiz_post),
        language=req.language,
        ts=ts_val,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return SessionResponse(status="recorded", session_id=record.session_id)


def compute_aggregate_stats(db: Session) -> StatsResponse:
    total_sessions = db.query(func.count(GameSessionRecord.id)).scalar() or 0
    scenario_rows = db.query(GameSessionRecord.scenario, func.count(GameSessionRecord.id)).group_by(GameSessionRecord.scenario).all()
    scenario_counts = {sc: count for sc, count in scenario_rows}

    choice_rows = db.query(GameSessionRecord.choice, func.count(GameSessionRecord.id)).group_by(GameSessionRecord.choice).all()
    choice_counts = {ch: count for ch, count in choice_rows}

    lang_rows = db.query(GameSessionRecord.language, func.count(GameSessionRecord.id)).group_by(GameSessionRecord.language).all()
    language_counts = {l: count for l, count in lang_rows}

    records_with_quiz = db.query(GameSessionRecord).filter(GameSessionRecord.quiz_pre_json != "[]", GameSessionRecord.quiz_post_json != "[]").all()
    improvements = []
    for rec in records_with_quiz:
        try:
            pre = json.loads(rec.quiz_pre_json)
            post = json.loads(rec.quiz_post_json)
            if isinstance(pre, list) and isinstance(post, list) and len(pre) > 0 and len(post) > 0:
                pre_score = sum(1 if item is True else (item if isinstance(item, (int, float)) else 0) for item in pre)
                post_score = sum(1 if item is True else (item if isinstance(item, (int, float)) else 0) for item in post)
                improvements.append(post_score - pre_score)
        except Exception:
            continue

    avg_improvement = round(float(sum(improvements) / len(improvements)), 2) if improvements else 0.0

    return StatsResponse(
        total_sessions=total_sessions,
        scenario_counts=scenario_counts,
        choice_counts=choice_counts,
        language_counts=language_counts,
        avg_quiz_improvement=avg_improvement,
    )


# ==========================================
# 4. ROUND 6: PROFILE, DELETION & OWNER OVERVIEW
# ==========================================

def upsert_session_profile(db: Session, req: SessionProfileRequest) -> SessionProfileResponse:
    """Saves anonymous role & profile fields onto SessionRecord, enforcing Under-13 minimization."""
    is_under_13 = req.age_band == "under_13"
    session = db.query(SessionRecord).filter(SessionRecord.session_id == req.session_id).first()
    if not session:
        session = SessionRecord(session_id=req.session_id)
        db.add(session)

    session.role = req.role
    session.age_band = req.age_band
    session.language = req.language

    if is_under_13:
        # COPPA / DPDP Under-13 protection: store role & age_band only; strip optional fields & nickname
        session.state = None
        session.place_type = None
        session.crop = None
        session.acres = None
        session.class_code = None
        session.nickname_hash = None
    else:
        session.state = req.state.strip() if req.state else None
        session.place_type = req.place_type
        session.crop = req.crop.strip() if req.crop else None
        session.acres = req.acres
        session.class_code = req.class_code.strip().upper() if req.class_code else None
        clean_nick = (req.nickname or "").strip()
        session.nickname_hash = hashlib.sha256(clean_nick.encode("utf-8")).hexdigest() if clean_nick else None

    db.commit()
    db.refresh(session)
    return SessionProfileResponse(
        status="saved",
        session_id=session.session_id,
        role=session.role,
        age_band=session.age_band,
        under_13_protected=is_under_13,
    )


def delete_session_data(db: Session, session_id: str) -> dict:
    """Deletes all session profile, events, and quiz attempts for a given session_id."""
    events_deleted = db.query(SessionEventRecord).filter(SessionEventRecord.session_id == session_id).delete()
    quizzes_deleted = db.query(QuizAttemptRecord).filter(QuizAttemptRecord.session_id == session_id).delete()
    sessions_deleted = db.query(SessionRecord).filter(SessionRecord.session_id == session_id).delete()
    db.commit()
    return {
        "status": "deleted",
        "session_id": session_id,
        "sessions_deleted": sessions_deleted,
        "events_deleted": events_deleted,
        "quizzes_deleted": quizzes_deleted,
    }


def compute_overview_stats(db: Session) -> OverviewResponse:
    """Computes anonymous owner-only aggregate overview across all sessions."""
    sessions = db.query(SessionRecord).all()
    total_sessions = len(sessions)
    role_counts: Dict[str, int] = {}
    choice_counts: Dict[str, int] = {}

    for s in sessions:
        r_key = s.role or "unspecified"
        role_counts[r_key] = role_counts.get(r_key, 0) + 1
        if s.first_choice:
            choice_counts[s.first_choice] = choice_counts.get(s.first_choice, 0) + 1

    # Also aggregate choice_made events
    choice_events = db.query(SessionEventRecord).filter(SessionEventRecord.event_type == "choice_made").all()
    for ev in choice_events:
        ch = ev.payload.get("choice") or ev.payload.get("option")
        if ch:
            choice_counts[ch] = choice_counts.get(ch, 0) + 1

    # Average quiz delta across sessions with both pre and post
    quizzes = db.query(QuizAttemptRecord).all()
    pre_map = {q.session_id: q.score for q in quizzes if q.stage == "pre"}
    post_map = {q.session_id: q.score for q in quizzes if q.stage == "post"}
    deltas = [post_map[sid] - pre_map[sid] for sid in pre_map if sid in post_map]
    avg_delta = round(sum(deltas) / len(deltas), 2) if deltas else 0.0

    return OverviewResponse(
        total_sessions=total_sessions,
        role_counts=role_counts,
        choice_counts=choice_counts,
        avg_quiz_delta=avg_delta,
    )


def compute_mistakes_overview(db: Session) -> MistakesOverviewResponse:
    """Computes anonymous counts per mistake and per event across all sessions."""
    events = db.query(SessionEventRecord).all()
    by_mistake: Dict[str, Dict[str, int]] = {}
    total_events = 0

    for ev in events:
        payload = ev.payload if isinstance(ev.payload, dict) else {}
        mistake_id = payload.get("mistakeId") or payload.get("simId")
        if not isinstance(mistake_id, str) or not mistake_id.strip():
            continue
        m_key = mistake_id.strip()[:64]
        e_key = (ev.event_type or "unknown")[:64]
        if m_key not in by_mistake:
            by_mistake[m_key] = {}
        by_mistake[m_key][e_key] = by_mistake[m_key].get(e_key, 0) + 1
        total_events += 1

    return MistakesOverviewResponse(
        total_events=total_events,
        by_mistake=by_mistake,
    )
