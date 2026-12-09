from sqlalchemy import create_engine, text, inspect

from app.models.database import Base, SessionRecord, SessionEventRecord, migrate_sessions_profile_columns
from app.config.settings import settings


def test_profile_validation_and_under13_minimization(client, db_session):
    # Invalid role rejected
    bad = client.post("/api/sessions/profile", json={
        "session_id": "wes_bad_role",
        "role": "admin",
        "language": "en",
    })
    assert bad.status_code == 422

    # Homemaker role accepted
    hm = client.post("/api/sessions/profile", json={
        "session_id": "wes_homemaker_test",
        "role": "homemaker",
        "age_band": "25_plus",
        "place_type": "City",
        "nickname": "HomeCook",
        "language": "en",
    })
    assert hm.status_code == 200
    assert hm.json()["role"] == "homemaker"
    client.delete("/api/sessions/wes_homemaker_test")

    # Out-of-bounds acres rejected
    bad_acres = client.post("/api/sessions/profile", json={
        "session_id": "wes_bad_acres",
        "role": "farmer",
        "acres": 999,
        "language": "en",
    })
    assert bad_acres.status_code == 422

    # Under-13 strips nickname, class_code, and optional fields
    sid = "wes_under13_test"
    res = client.post("/api/sessions/profile", json={
        "session_id": sid,
        "role": "student",
        "age_band": "under_13",
        "class_code": "CLS123",
        "nickname": "SecretKid",
        "language": "en",
    })
    assert res.status_code == 200
    body = res.json()
    assert body["under_13_protected"] is True

    rec = db_session.query(SessionRecord).filter(SessionRecord.session_id == sid).first()
    assert rec is not None
    assert rec.role == "student"
    assert rec.age_band == "under_13"
    assert rec.nickname_hash is None
    assert rec.class_code is None
    assert rec.state is None
    assert rec.place_type is None

    client.delete(f"/api/sessions/{sid}")


def test_migration_on_fresh_and_existing_sqlite_db(tmp_path):
    db_file = tmp_path / "legacy_sessions.db"
    eng = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})
    with eng.begin() as conn:
        conn.execute(text("""
            CREATE TABLE sessions (
                id INTEGER PRIMARY KEY,
                session_id VARCHAR(128) NOT NULL UNIQUE,
                class_code VARCHAR(8),
                scenario VARCHAR(64) NOT NULL DEFAULT 'farm_crop_residue',
                first_choice VARCHAR(64),
                device_class VARCHAR(32) NOT NULL DEFAULT 'desktop',
                quality_tier VARCHAR(16) NOT NULL DEFAULT 'Medium',
                rank VARCHAR(8),
                net_balance INTEGER NOT NULL DEFAULT 0,
                session_duration_sec FLOAT NOT NULL DEFAULT 0.0,
                created_at DATETIME NOT NULL,
                updated_at DATETIME NOT NULL
            )
        """))
        conn.execute(text("""
            INSERT INTO sessions (session_id, created_at, updated_at)
            VALUES ('legacy_1', '2026-01-01', '2026-01-01')
        """))

    # Run migration twice to prove idempotency on existing DB
    migrate_sessions_profile_columns(eng)
    migrate_sessions_profile_columns(eng)

    cols = {c["name"] for c in inspect(eng).get_columns("sessions")}
    for expected in ["role", "age_band", "state", "place_type", "crop", "acres", "language", "nickname_hash"]:
        assert expected in cols

    # Fresh DB via Base.metadata.create_all
    fresh_eng = create_engine(f"sqlite:///{tmp_path / 'fresh.db'}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=fresh_eng)
    migrate_sessions_profile_columns(fresh_eng)
    fresh_cols = {c["name"] for c in inspect(fresh_eng).get_columns("sessions")}
    assert "role" in fresh_cols and "nickname_hash" in fresh_cols


def test_events_delete_my_data_and_by_role_summary(client, db_session, monkeypatch):
    # Create class
    cls_res = client.post("/api/classes", json={"name": "Role Test Class"})
    assert cls_res.status_code == 201
    cls_data = cls_res.json()
    code = cls_data["class_code"]
    token = cls_data["teacher_token"]

    sid = "wes_r6_delete_test"
    p_res = client.post("/api/sessions/profile", json={
        "session_id": sid,
        "role": "student",
        "age_band": "13_17",
        "class_code": code,
        "nickname": "Tester",
        "language": "en",
    })
    assert p_res.status_code == 200

    # Log events
    for ev in ["intro_viewed", "role_selected", "game_started", "choice_made", "rewind_used", "comparison_opened", "season_completed"]:
        ev_res = client.post("/api/sessions/events", json={
            "session_id": sid,
            "event_type": ev,
            "payload": {"choice": "happy_seeder"} if ev == "choice_made" else {},
        })
        assert ev_res.status_code == 201

    # Dashboard includes role_counts & age_band_counts
    dash = client.get(f"/api/classes/{code}/dashboard?token={token}")
    assert dash.status_code == 200
    d_json = dash.json()
    assert d_json["role_counts"].get("student", 0) >= 1
    assert d_json["age_band_counts"].get("13_17", 0) >= 1

    # CSV export includes Role and Age Band
    csv_res = client.get(f"/api/classes/{code}/export.csv?token={token}")
    assert csv_res.status_code == 200
    assert "Role,Age Band" in csv_res.text

    # Owner overview requires valid token
    assert client.get("/api/overview?token=wrong").status_code == 403
    monkeypatch.setenv("OWNER_DASHBOARD_TOKEN", "owner-secret-test")
    ov = client.get("/api/overview?token=owner-secret-test")
    assert ov.status_code == 200
    assert ov.json()["role_counts"].get("student", 0) >= 1

    # Delete my data removes profile and events
    del_res = client.delete(f"/api/sessions/{sid}")
    assert del_res.status_code == 200
    assert del_res.json()["sessions_deleted"] >= 1
    assert del_res.json()["events_deleted"] >= 7

    db_session.expire_all()
    assert db_session.query(SessionRecord).filter(SessionRecord.session_id == sid).first() is None
    assert db_session.query(SessionEventRecord).filter(SessionEventRecord.session_id == sid).first() is None
