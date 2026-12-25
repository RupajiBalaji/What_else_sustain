import asyncio

from fastapi import APIRouter
from ..models.schemas import HealthResponse
from ..models.database import get_db_info, normalized_url

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse)
async def get_health():
    """Render probes this web service. Report DB outages without disabling the UI."""
    try:
        info = await asyncio.wait_for(asyncio.to_thread(get_db_info), timeout=1.5)
    except asyncio.TimeoutError:
        info = {"db_type": "sqlite" if normalized_url.startswith("sqlite") else "postgres",
                "db_status": "unavailable"}
    return HealthResponse(
        status="ok" if info["db_status"] == "connected" else "degraded",
        db_type=info["db_type"],
        db_status=info["db_status"],
    )
