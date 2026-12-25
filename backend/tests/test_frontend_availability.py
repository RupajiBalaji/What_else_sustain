from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from backend.app.main import app
from backend.app.models import database


def test_static_site_and_recovery_during_database_outage(monkeypatch):
    monkeypatch.setattr(database, "_initialized", False)
    monkeypatch.setattr(database, "_retry_at", 0)
    failure = OperationalError("private-host", None, Exception("unreachable"))
    with patch.object(database, "init_db", side_effect=failure) as init, TestClient(app) as client:
        for path in ("/", "/index.html", "/hub", "/farm"):
            response = client.get(path)
            assert response.status_code == 200
            assert 'id="root"' in response.text
        init.assert_not_called()
        for _ in range(2):
            result = client.get("/api/stats")
            assert result.status_code == 503
            assert "private-host" not in result.text
        init.assert_called_once()
        assert client.get("/").status_code == 200
        monkeypatch.setattr(database, "_retry_at", 0)
        init.side_effect = None
        database.ensure_schema()
        assert database._initialized


def test_render_probe_keeps_routing_to_the_frontend_when_database_is_down(client):
    with patch("backend.app.routers.health.get_db_info",
               return_value={"db_type": "postgres", "db_status": "unavailable"}):
        response = client.get("/api/health")
        assert response.status_code == 200
        assert response.json()["status"] == "degraded"
        assert response.json()["db_status"] == "unavailable"
        assert client.get("/").status_code == 200
