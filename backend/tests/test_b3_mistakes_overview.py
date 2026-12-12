from fastapi.testclient import TestClient
from app.main import app


def test_b3_mistakes_overview_auth_aggregation_and_delete(monkeypatch):
    monkeypatch.setenv("OWNER_DASHBOARD_TOKEN", "test-owner-secret")

    with TestClient(app) as client:
        # 1. Missing or invalid owner key must be rejected
        no_key = client.get("/api/overview/mistakes")
        assert no_key.status_code == 422

        bad_key = client.get("/api/overview/mistakes?token=wrong-key")
        assert bad_key.status_code == 403

        # 2. Record sim_* events for a session
        sid = "b3-test-session-001"
        client.post(
            "/api/sessions/profile",
            json={"session_id": sid, "role": "citizen", "language": "en"},
        )
        for ev_type in ["sim_started", "sim_choice", "sim_whatelse", "sim_compare", "sim_pledge"]:
            res = client.post(
                "/api/sessions/events",
                json={
                    "session_id": sid,
                    "event_type": ev_type,
                    "payload": {"mistakeId": "plastic_single_use_bottles", "simId": "plastic_single_use_bottles"},
                },
            )
            assert res.status_code in (200, 201)

        # 3. Owner endpoint returns aggregated counts
        ok_res = client.get("/api/overview/mistakes?token=test-owner-secret")
        assert ok_res.status_code == 200
        body = ok_res.json()
        assert body["total_events"] >= 5
        counts = body["by_mistake"]["plastic_single_use_bottles"]
        assert counts["sim_started"] >= 1
        assert counts["sim_pledge"] >= 1

        # 4. Delete-my-data removes the new events
        del_res = client.delete(f"/api/sessions/{sid}")
        assert del_res.status_code == 200
        assert del_res.json()["events_deleted"] >= 5
