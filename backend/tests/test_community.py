from datetime import datetime, timedelta
from backend.app.services.community import IST, weekly_board


def test_weekly_team_board(client, db_session):
    code = client.post("/api/classes", json={"name": "Eco club"}).json()["class_code"]
    def profile(sid, age="13_17", group=code):
        assert client.post("/api/sessions/profile", json={
            "session_id": sid, "role": "student", "age_band": age, "class_code": group
        }).status_code == 200

    def board(sid):
        return client.post("/api/community/week", json={"session_id": sid}).json()

    profile("alpha")
    profile("beta")
    profile("young", "under_13")
    profile("outside", group="ZZ")
    for sid in ("alpha", "alpha", "beta", "young", "outside"):
        for sim in ("water_running_taps", "made_up", []):
            assert client.post("/api/sessions/events", json={
                "session_id": sid, "event_type": "sim_pledge",
                "payload": {"simId": sim, "scoreClass": code}
            }).status_code == 201
    result = board("alpha")
    assert result["teams"] == [1, 1]
    assert result["team"] != board("beta")["team"]
    assert result["participants"] == result["pledges"] == 4
    assert all(board(s)["teams"] is None for s in ("outside", "young", "unknown"))
    assert "alpha" not in str(result) and code not in str(result)
    profile("outside")
    assert board("outside")["teams"] == [1, 1]
    later = datetime.now(IST) + timedelta(days=7)
    assert weekly_board(db_session, "alpha", later)["pledges"] == 0
