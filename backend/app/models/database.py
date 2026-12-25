import json
from threading import Lock
from time import monotonic
from sqlalchemy.exc import OperationalError, TimeoutError as PoolTimeout
from fastapi import HTTPException
from datetime import datetime, timezone
from typing import Generator
from sqlalchemy import create_engine, text, inspect, Column, Integer, String, Float, Text, DateTime, ForeignKey
from sqlalchemy.orm import declarative_base, sessionmaker, Session, relationship
from ..config.settings import settings

normalized_url = settings.get_database_url()

# Database engine initialization with SQLite / PostgreSQL connection handling
if normalized_url.startswith("sqlite"):
    engine = create_engine(
        normalized_url,
        connect_args={"check_same_thread": False},
        pool_pre_ping=True,
    )
else:
    engine = create_engine(
        normalized_url,
        pool_pre_ping=True,
        connect_args={"connect_timeout": 3},
        pool_timeout=3,
        pool_size=5,
        max_overflow=10,
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# --- Section 7.1 Core Educational and Analytics Tables ---

class SchoolRecord(Base):
    __tablename__ = "schools"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    district = Column(String(128), nullable=True)
    state = Column(String(64), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)


class ClassRecord(Base):
    __tablename__ = "classes"

    id = Column(Integer, primary_key=True, index=True)
    class_code = Column(String(8), index=True, unique=True, nullable=False)
    name = Column(String(128), nullable=False)
    teacher_token = Column(String(64), index=True, nullable=False)
    school_id = Column(Integer, ForeignKey("schools.id"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)


class StudentRecord(Base):
    __tablename__ = "students"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(String(128), index=True, unique=True, nullable=False)
    class_code = Column(String(8), index=True, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)


class ScenarioRunRecord(Base):
    __tablename__ = "scenario_runs"

    id = Column(Integer, primary_key=True, index=True)
    run_id = Column(String(128), index=True, unique=True, nullable=False)
    session_id = Column(String(128), index=True, nullable=False)
    class_code = Column(String(8), index=True, nullable=True)
    scenario_id = Column(String(64), default="farm_crop_residue", nullable=False)
    first_choice = Column(String(64), nullable=True)
    final_choice = Column(String(64), nullable=True)
    rewind_count = Column(Integer, default=0, nullable=False)
    smoke_exposure = Column(Float, default=0.0, nullable=False)
    net_balance = Column(Integer, default=0, nullable=False)
    metrics_json = Column(Text, default="{}", nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)


class AggregatedMetricRecord(Base):
    __tablename__ = "aggregated_metrics"

    id = Column(Integer, primary_key=True, index=True)
    metric_key = Column(String(128), index=True, unique=True, nullable=False)
    metric_value = Column(Float, default=0.0, nullable=False)
    category = Column(String(64), nullable=True)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)


# --- Session and Event Tracking Tables ---

class SessionRecord(Base):
    __tablename__ = "sessions"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String(128), index=True, unique=True, nullable=False)
    class_code = Column(String(8), index=True, nullable=True)
    scenario = Column(String(64), default="farm_crop_residue", nullable=False)
    first_choice = Column(String(64), nullable=True)
    device_class = Column(String(32), default="desktop", nullable=False)
    quality_tier = Column(String(16), default="Medium", nullable=False)
    rank = Column(String(8), nullable=True)
    net_balance = Column(Integer, default=0, nullable=False)
    session_duration_sec = Column(Float, default=0.0, nullable=False)
    role = Column(String(24), nullable=True)
    age_band = Column(String(16), nullable=True)
    state = Column(String(64), nullable=True)
    place_type = Column(String(32), nullable=True)
    crop = Column(String(64), nullable=True)
    acres = Column(Float, nullable=True)
    language = Column(String(8), default="en", nullable=False)
    nickname_hash = Column(String(64), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)


class SessionEventRecord(Base):
    __tablename__ = "session_events"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String(128), index=True, nullable=False)
    event_type = Column(String(64), index=True, nullable=False)
    payload_json = Column(Text, default="{}", nullable=False)
    ts = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    @property
    def payload(self):
        try:
            return json.loads(self.payload_json)
        except Exception:
            return {}


class QuizAttemptRecord(Base):
    __tablename__ = "quiz_attempts"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String(128), index=True, nullable=False)
    stage = Column(String(16), index=True, nullable=False)  # "pre" or "post"
    score = Column(Integer, nullable=False)
    total = Column(Integer, default=5, nullable=False)
    duration_ms = Column(Integer, default=0, nullable=False)
    answers_json = Column(Text, default="{}", nullable=False)
    ts = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    @property
    def answers(self):
        try:
            return json.loads(self.answers_json)
        except Exception:
            return {}


# Legacy record retained for backwards compatibility with earlier /api/sessions payload
class GameSessionRecord(Base):
    __tablename__ = "game_sessions"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String(128), index=True, nullable=False)
    scenario = Column(String(64), index=True, nullable=False)
    choice = Column(String(64), index=True, nullable=False)
    smoke_index = Column(Float, nullable=True)
    quiz_pre_json = Column(Text, default="[]", nullable=False)
    quiz_post_json = Column(Text, default="[]", nullable=False)
    language = Column(String(8), default="en", nullable=False)
    ts = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    @property
    def quiz_pre(self):
        try:
            return json.loads(self.quiz_pre_json)
        except Exception:
            return []

    @property
    def quiz_post(self):
        try:
            return json.loads(self.quiz_post_json)
        except Exception:
            return []


def get_db_info() -> dict:
    """Probes the configured database and returns its driver type and connectivity status."""
    url = settings.get_database_url()
    db_type = "postgres" if url.startswith("postgres") else "sqlite"
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"db_type": db_type, "db_status": "connected"}
    except Exception:
        return {"db_type": db_type, "db_status": "unavailable"}


def migrate_sessions_profile_columns(bind_engine=None):
    """Idempotently adds Round 6 profile columns to an existing sessions table (SQLite & Postgres)."""
    target = bind_engine or engine
    insp = inspect(target)
    if not insp.has_table("sessions"):
        return
    existing = {col["name"] for col in insp.get_columns("sessions")}
    columns_to_add = [
        ("role", "VARCHAR(24)"),
        ("age_band", "VARCHAR(16)"),
        ("state", "VARCHAR(64)"),
        ("place_type", "VARCHAR(32)"),
        ("crop", "VARCHAR(64)"),
        ("acres", "FLOAT"),
        ("language", "VARCHAR(8) DEFAULT 'en'"),
        ("nickname_hash", "VARCHAR(64)"),
    ]
    with target.begin() as conn:
        for col_name, col_type in columns_to_add:
            if col_name not in existing:
                conn.execute(text(f"ALTER TABLE sessions ADD COLUMN {col_name} {col_type}"))


def init_db():
    """Idempotently ensures all application tables are migrated and present."""
    Base.metadata.create_all(bind=engine)
    migrate_sessions_profile_columns(engine)


_init_lock = Lock()
_initialized = False
_retry_at = 0.0


def ensure_schema():
    """Only DB-backed requests initialize tables. Back off during an outage."""
    global _initialized, _retry_at
    if _initialized:
        return
    with _init_lock:
        if _initialized:
            return
        if monotonic() >= _retry_at:
            try:
                init_db()
            except (OperationalError, PoolTimeout):
                _retry_at = monotonic() + 15
            else:
                _initialized = True
                return
        raise HTTPException(503, "Database temporarily unavailable", headers={"Retry-After": "15"})


def get_db() -> Generator[Session, None, None]:
    ensure_schema()
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
