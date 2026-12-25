import os
from typing import Union, Optional, Dict, Any
from fastapi import APIRouter, Depends, status, Response, Query, Request, HTTPException
from pydantic import BaseModel, Field, ValidationError
from ..services.community import weekly_board
from sqlalchemy.orm import Session
from ..config.settings import settings
from ..models.database import get_db
from ..models.schemas import (
    SessionCreateRequest,
    SessionResponse,
    StatsResponse,
    SessionInitRequest,
    SessionInitResponse,
    SessionUnifiedRequest,
    SessionEventCreate,
    SessionEventByIdRequest,
    SessionEventResponse,
    SessionProfileRequest,
    SessionProfileResponse,
    OverviewResponse,
    MistakesOverviewResponse,
    QuizAttemptCreate,
    QuizAttemptResponse,
    SessionSummaryResponse,
    ClassCreateRequest,
    ClassCreateResponse,
    ClassValidateResponse,
    ClassDashboardResponse
)
from ..services.session_service import (
    save_game_session,
    compute_aggregate_stats,
    init_or_get_session,
    add_session_event,
    record_quiz_attempt,
    get_session_summary,
    create_class,
    validate_class,
    get_class_dashboard,
    export_class_csv,
    upsert_session_profile,
    delete_session_data,
    compute_overview_stats,
    compute_mistakes_overview,
)

router = APIRouter(tags=["Sessions & Classes"])


# ==========================================
# 1. SESSION LIFECYCLE & TELEMETRY (Task P3-02)
# ==========================================

@router.post("/sessions", status_code=status.HTTP_201_CREATED)
def create_session(
    body: SessionUnifiedRequest,
    db: Session = Depends(get_db)
):
    """
    Initialize a new play session (Task P3-02) or record legacy gameplay result.
    Strictly forbids names, emails, IP addresses, or personal identifiable info.
    """
    data = body.model_dump(exclude_unset=True)
    if body.choice is not None:
        return save_game_session(db, SessionCreateRequest(**data))
    return init_or_get_session(db, SessionInitRequest(**data))


@router.post("/sessions/{session_id}/events", response_model=SessionEventResponse, status_code=status.HTTP_201_CREATED)
def post_session_event(
    session_id: str,
    event: SessionEventCreate,
    db: Session = Depends(get_db)
):
    """
    Append an anonymous game event (phase_change, choice_made, rewind_triggered, etc.).
    """
    return add_session_event(db, session_id, event)


@router.post("/sessions/{session_id}/quiz", response_model=QuizAttemptResponse, status_code=status.HTTP_201_CREATED)
def post_quiz_attempt(
    session_id: str,
    attempt: QuizAttemptCreate,
    db: Session = Depends(get_db)
):
    """
    Record pre-check or post-check quiz scores and answer mapping.
    """
    return record_quiz_attempt(db, session_id, attempt)


@router.get("/sessions/{session_id}/summary", response_model=SessionSummaryResponse)
def get_summary(
    session_id: str,
    db: Session = Depends(get_db)
):
    """
    Retrieve session summary, choices made, quiz deltas, and duration.
    """
    return get_session_summary(db, session_id)


# ==========================================
# 2. CLASS CODE & TEACHER DASHBOARD (Tasks P3-04 & P3-05)
# ==========================================

@router.post("/classes", response_model=ClassCreateResponse, status_code=status.HTTP_201_CREATED)
def create_new_class(
    body: ClassCreateRequest,
    db: Session = Depends(get_db)
):
    """
    Create a new class for a teacher. Returns a unique 6-character code and management token.
    """
    return create_class(db, body)


@router.get("/classes/{class_code}", response_model=ClassValidateResponse)
def check_class_code(
    class_code: str,
    db: Session = Depends(get_db)
):
    """
    Validate a class code for students before starting a session.
    """
    return validate_class(db, class_code)


@router.get("/classes/{class_code}/dashboard", response_model=ClassDashboardResponse)
def get_dashboard(
    class_code: str,
    token: str = Query(..., description="Teacher secret management token"),
    db: Session = Depends(get_db)
):
    """
    Retrieve real-time aggregate learning metrics for the teacher dashboard.
    """
    return get_class_dashboard(db, class_code, token)


@router.get("/classes/{class_code}/export.csv")
def download_csv(
    class_code: str,
    token: str = Query(..., description="Teacher secret management token"),
    db: Session = Depends(get_db)
):
    """
    Export all anonymous class session data as a CSV download.
    """
    csv_data = export_class_csv(db, class_code, token)
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename=class_{class_code.upper()}_export.csv"
        }
    )


# ==========================================
# 3. GLOBAL AGGREGATE STATS
# ==========================================

@router.get("/stats", response_model=StatsResponse)
def get_stats(db: Session = Depends(get_db)):
    """
    Aggregate gameplay metrics across all anonymous sessions.
    """
    return compute_aggregate_stats(db)


@router.post("/sessions/profile", response_model=SessionProfileResponse, status_code=status.HTTP_200_OK)
def save_session_profile(
    body: SessionProfileRequest,
    db: Session = Depends(get_db)
):
    """Save anonymous role & profile fields for a session (Under-13 minimized)."""
    return upsert_session_profile(db, body)


@router.post("/sessions/events", response_model=SessionEventResponse, status_code=status.HTTP_201_CREATED)
def post_event_by_body(
    body: SessionEventByIdRequest,
    db: Session = Depends(get_db)
):
    """Append an anonymous game event when session_id is supplied in body."""
    return add_session_event(db, body.session_id, SessionEventCreate(event_type=body.event_type, payload=body.payload))


@router.delete("/sessions/{session_id}")
def remove_session_data(
    session_id: str,
    db: Session = Depends(get_db)
):
    """Delete all stored profile, event, and quiz data for a session_id."""
    return delete_session_data(db, session_id)


@router.get("/overview", response_model=OverviewResponse)
def get_owner_overview(
    token: str = Query(..., description="Owner dashboard secret token"),
    db: Session = Depends(get_db)
):
    """Owner-only anonymous aggregate overview (counts by role, choices, avg quiz change)."""
    expected = (os.getenv("OWNER_DASHBOARD_TOKEN") or settings.OWNER_DASHBOARD_TOKEN or "").strip()
    if not expected or token != expected:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid owner overview token")
    return compute_overview_stats(db)


@router.get("/overview/mistakes", response_model=MistakesOverviewResponse)
def get_owner_mistakes_overview(
    token: str = Query(..., description="Owner dashboard secret token"),
    db: Session = Depends(get_db)
):
    """Owner-only anonymous counts per mistake and per event (no personal data)."""
    expected = (os.getenv("OWNER_DASHBOARD_TOKEN") or settings.OWNER_DASHBOARD_TOKEN or "").strip()
    if not expected or token != expected:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid owner overview token")
    return compute_mistakes_overview(db)


class BoardRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=128)


@router.post("/community/week")
def community_week(body: BoardRequest, db: Session = Depends(get_db)):
    return weekly_board(db, body.session_id)
