from datetime import datetime
from typing import Any, Dict, List, Optional, Union
from pydantic import BaseModel, Field, model_validator


# --- Health ---
class HealthResponse(BaseModel):
    status: str = "ok"
    db_type: str = "sqlite"
    db_status: str = "connected"


# --- Advisor ---
class FarmContext(BaseModel):
    state: str = Field(max_length=40)
    crop: str = Field(max_length=20)
    acres: float = Field(ge=1, le=20)
    season: int = Field(default=1, ge=1)
    choices: List[str] = Field(default_factory=list, max_length=3)


class AdvisorRequest(BaseModel):
    farm: Optional[FarmContext] = None
    prompt: Any = None
    lang: str = "en"


class AdvisorResponse(BaseModel):
    answer: Optional[str] = None
    source: str = "offline"
    fallbackNeeded: bool = False
    message: Optional[str] = None


# --- AI Scenario Director (Section 7.2) ---
class ScenarioDirectorRequest(BaseModel):
    state: str = Field(default="Punjab", description="State name, e.g. Punjab, Haryana, UP, Telangana, Andhra Pradesh")
    crop: str = Field(default="paddy", description="Crop type, e.g. paddy, wheat")
    acres: float = Field(default=5.0, ge=1.0, le=20.0, description="Acres cultivated (1-20)")
    season: int = Field(default=1, ge=1, description="Current season index")
    language: str = Field(default="en", description="Language code (en, te, hi)")
    playerHistorySummary: Optional[str] = Field(default=None, max_length=100)


class ScenarioDirectorResponse(BaseModel):
    introStory: str
    whyPeopleBurnHere: str
    featuredAlternatives: List[str]
    localHint: str
    villageName: str
    eventSuggestion: str
    source: str = "offline"


# --- Smoke Simulation ---
class SmokeSimulationRequest(BaseModel):
    acres: float = Field(..., gt=0, description="Field size in acres")
    wind_speed_ms: float = Field(..., ge=0, description="Wind speed in m/s")
    wind_dir_deg: float = Field(..., ge=0, le=360, description="Wind direction in degrees (0=North, 90=East, etc.)")
    distance_to_village_m: float = Field(..., gt=0, description="Distance from burn field to village in meters")
    burn_minutes: float = Field(..., gt=0, description="Duration of burning in minutes")


class SmokeSimulationResponse(BaseModel):
    player_smoke_index: float = Field(..., ge=0, le=100, description="Relative smoke exposure index (0-100) for player")
    village_smoke_index: float = Field(..., ge=0, le=100, description="Relative smoke exposure index (0-100) for village")
    grid: List[List[float]] = Field(..., description="40x40 relative smoke plume dispersion grid (0.0 to 1.0)")
    grid_size: int = 40
    grid_extent_m: float = 2000.0
    disclaimer: str = "Modelled game estimate, not a measured air-quality reading."
    all_params_verified: bool = False


# --- Play Session Tracking ---
class SessionCreateRequest(BaseModel):
    session_id: str = Field(..., min_length=1, max_length=128)
    scenario: str = Field(..., min_length=1, max_length=64)
    choice: str = Field(..., min_length=1, max_length=64)
    smoke_index: Optional[float] = None
    quiz_pre: List[Any] = Field(default_factory=list)
    quiz_post: List[Any] = Field(default_factory=list)
    language: str = Field(default="en", max_length=8)
    ts: Optional[Union[datetime, str]] = None


class SessionResponse(BaseModel):
    status: str = "recorded"
    session_id: str


class StatsResponse(BaseModel):
    total_sessions: int
    scenario_counts: Dict[str, int]
    choice_counts: Dict[str, int]
    language_counts: Dict[str, int]
    avg_quiz_improvement: float


# --- Task P3-02 Session Architecture Schemas ---

class SessionInitRequest(BaseModel):
    student_age_band: Optional[str] = Field(default=None, pattern="^(13_17|18_24|25_plus)$")
    session_id: Optional[str] = None
    class_code: Optional[str] = None
    scenario: str = "farm_crop_residue"
    device_class: str = "desktop"
    quality_tier: str = "Medium"


class SessionUnifiedRequest(BaseModel):
    student_age_band: Optional[str] = Field(default=None, pattern="^(13_17|18_24|25_plus)$")
    choice: Optional[str] = None
    scenario: Optional[str] = None
    session_id: Optional[str] = None
    class_code: Optional[str] = None
    device_class: Optional[str] = None
    quality_tier: Optional[str] = None
    smoke_index: Optional[float] = None
    quiz_pre: Optional[List[int]] = None
    quiz_post: Optional[List[int]] = None
    language: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def validate_payload(cls, data: Any):
        if not isinstance(data, dict):
            raise ValueError("Payload must be a dictionary")
        if "choice" in data:
            SessionCreateRequest.model_validate(data)
        else:
            SessionInitRequest.model_validate(data)
        return data


class SessionInitResponse(BaseModel):
    status: str = "created"
    session_id: str
    class_code: Optional[str] = None


class SessionEventCreate(BaseModel):
    event_type: str = Field(..., min_length=1, max_length=64, pattern="^[a-z0-9_]{1,64}$")
    payload: Dict[str, Any] = Field(default_factory=dict)
    ts: Optional[Union[datetime, str]] = None


class SessionEventResponse(BaseModel):
    status: str = "recorded"
    event_id: int
    session_id: str


class QuizAttemptCreate(BaseModel):
    stage: str = Field(..., pattern="^(pre|post)$")
    score: int = Field(..., ge=0)
    total: int = Field(default=5, ge=1)
    duration_ms: int = Field(default=0, ge=0)
    answers: Dict[str, Any] = Field(default_factory=dict)


class QuizAttemptResponse(BaseModel):
    status: str = "recorded"
    attempt_id: int
    session_id: str
    stage: str
    score: int
    total: int


class SessionSummaryResponse(BaseModel):
    session_id: str
    class_code: Optional[str] = None
    scenario: str
    first_choice: Optional[str] = None
    alternatives_tried: List[str] = Field(default_factory=list)
    pre_score: Optional[int] = None
    post_score: Optional[int] = None
    quiz_delta: Optional[int] = None
    rank: Optional[str] = None
    net_balance: int = 0
    duration_sec: float = 0.0
    events_count: int = 0


# --- Task P3-04 & P3-05 Class & Teacher Schemas ---

class ClassCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=128)


class ClassCreateResponse(BaseModel):
    class_code: str
    name: str
    teacher_token: str
    manage_url: str


class ClassValidateResponse(BaseModel):
    valid: bool
    class_code: str
    name: Optional[str] = None


class ClassDashboardResponse(BaseModel):
    class_code: str
    name: str
    total_players: int
    first_choice_burn_count: int
    first_choice_burn_percentage: float
    alternatives_tried_counts: Dict[str, int]
    quiz_pairs: int = 0
    quiz_pre_count: int = 0
    quiz_post_count: int = 0
    avg_quiz_pre: float
    avg_quiz_post: float
    avg_quiz_delta: float
    rank_distribution: Dict[str, int]
    avg_session_time_sec: float
    role_counts: Dict[str, int] = Field(default_factory=dict)
    age_band_counts: Dict[str, int] = Field(default_factory=dict)


class SessionProfileRequest(BaseModel):
    session_id: str = Field(..., min_length=1, max_length=128)
    role: str = Field(..., pattern="^(farmer|student|citizen|homemaker)$")
    age_band: Optional[str] = Field(default=None, pattern="^(under_13|13_17|18_24|25_plus)$")
    state: Optional[str] = Field(default=None, max_length=64)
    place_type: Optional[str] = Field(default=None, pattern="^(City|Town|Village)$")
    crop: Optional[str] = Field(default=None, max_length=64)
    acres: Optional[float] = Field(default=None, ge=1.0, le=500.0)
    language: str = Field(default="en", pattern="^(en|te|hi)$")
    class_code: Optional[str] = Field(default=None, max_length=8)
    nickname: Optional[str] = Field(default=None, max_length=20)


class SessionProfileResponse(BaseModel):
    status: str = "saved"
    session_id: str
    role: str
    age_band: Optional[str] = None
    under_13_protected: bool = False


class SessionEventByIdRequest(BaseModel):
    session_id: str = Field(..., min_length=1, max_length=128)
    event_type: str = Field(..., min_length=1, max_length=64, pattern="^[a-z0-9_]{1,64}$")
    payload: Dict[str, Any] = Field(default_factory=dict)


class OverviewResponse(BaseModel):
    total_sessions: int
    role_counts: Dict[str, int]
    choice_counts: Dict[str, int]
    avg_quiz_delta: float


class MistakesOverviewResponse(BaseModel):
    total_events: int
    by_mistake: Dict[str, Dict[str, int]] = Field(default_factory=dict)
