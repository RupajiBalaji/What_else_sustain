import os
import sys
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
BACKEND_DIR = Path(__file__).resolve().parent.parent

if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Never run drop_all on a developer's DATABASE_URL. Only use the disposable CI service.
use_postgres = os.getenv("WES_TEST_POSTGRES") == "1"
if use_postgres and os.getenv("GITHUB_ACTIONS") != "true":
    raise RuntimeError("Postgres tests require the disposable GitHub Actions service")
os.environ["DATABASE_URL"] = (
    "postgresql://postgres:postgres@127.0.0.1:5432/wes_ci_test" if use_postgres
    else "sqlite:///:memory:"
)
os.environ["GEMINI_ENABLED"] = "true"
os.environ["GEMINI_API_KEY"] = ""
os.environ["GEMINI_API_KEYS"] = ""

from backend.app.main import app
from backend.app.models.database import Base, engine, get_db
from backend.app.services.advisor_service import _rate_limit_map

# StaticPool ensures SQLite in-memory database persists across all sessions and threads
test_engine = engine if use_postgres else create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def db_session():
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    _rate_limit_map.clear()

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    _rate_limit_map.clear()
