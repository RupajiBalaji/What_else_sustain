import json
import httpx
import pytest
from backend.app.services import gemini


@pytest.fixture
def upstream(monkeypatch):
    monkeypatch.setattr(gemini.settings, "GEMINI_API_KEY", "test-token")
    monkeypatch.setattr(gemini, "_cache", {})
    monkeypatch.setattr(gemini, "_hourly_gemini_calls", [])
    calls, replies = [], []

    async def post(self, url, json, headers):
        assert "test-token" not in url
        assert headers["x-goog-api-key"] == "test-token"
        assert gemini.settings.GEMINI_MODEL in url
        calls.append(json)
        reply = replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        if isinstance(reply, int):
            return httpx.Response(reply)
        return httpx.Response(200, json={"candidates": [{
            "finishReason": "STOP", "content": {"parts": [{"text": reply}]}
        }]})

    class FakeClient:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

    FakeClient.post = post
    monkeypatch.setattr(httpx, "AsyncClient", FakeClient)
    return calls, replies


@pytest.mark.parametrize("lang,answer", [
    ("hi", "पराली को मिट्टी पर फैलाएँ।"), ("te", "గడ్డిని నేలపై పరచండి."),
    ("en", "Compare mulching with baling."),
])
def test_advisor_context_and_cache(client, upstream, lang, answer):
    calls, replies = upstream
    replies.append(answer)
    body = {"prompt": "straw", "lang": lang, "farm": {
        "state": "Punjab", "crop": "Paddy", "acres": 5, "choices": ["burn", "private-name"]}}
    for _ in range(2):
        data = client.post("/api/advisor", json=body).json()
        assert data["answer"] == answer and data["source"] == "gemini"
    assert len(calls) == 1
    assert gemini.LANGUAGES[lang] in calls[0]["systemInstruction"]["parts"][0]["text"]
    assert json.loads(calls[0]["contents"][0]["parts"][0]["text"])["farm"]["recentChoices"] == ["burn"]


@pytest.mark.parametrize("bad", [429, 503, httpx.ReadTimeout("test-token"), "Save १२%", "Earn ₹lots"])
def test_transient_failure_recovers(client, upstream, bad):
    calls, replies = upstream
    replies.extend([bad, "Mulch protects the soil."])
    body = {"prompt": "straw"}
    response = client.post("/api/advisor", json=body)
    assert response.json()["source"] == "offline" and "test-token" not in response.text
    assert client.post("/api/advisor", json=body).json()["source"] == "gemini"


def test_scenario_validation_and_history(client, upstream):
    calls, replies = upstream
    story = {"introStory": "Try mulching to retain moisture.", "whyPeopleBurnHere": "short_window",
             "featuredAlternatives": ["mulch", "happy_seeder", "bio_decomposer", "bale_sell"],
             "eventSuggestion": "diesel_hike"}
    replies.extend(["{}", json.dumps(dict(story, introStory="Save 5%")),
                    json.dumps(dict(story, featuredAlternatives=["burn"])), json.dumps(story), 429])
    body = {"playerHistorySummary": "burn,burn", "season": 3}
    for source in ["offline"] * 3 + ["gemini"] * 2:
        data = client.post("/api/director/scenario", json=body).json()
        assert data["source"] == source
        assert data["localHint"] == "hint_soil_moisture"
    assert len(calls) == 4
    assert client.post("/api/director/scenario", json=dict(body, acres=7)).json()["source"] == "offline"
    assert len(calls) == 5


def test_ceiling(client, upstream, monkeypatch):
    monkeypatch.setattr(gemini, "MAX_GEMINI_CALLS_PER_HOUR", 0)
    assert client.post("/api/advisor", json={"prompt": "straw"}).json()["source"] == "offline"
    assert not upstream[0]


def test_disabled_with_key_uses_local_guidance(client, monkeypatch):
    monkeypatch.setattr(gemini.settings, "GEMINI_ENABLED", False)
    monkeypatch.setattr(gemini.settings, "GEMINI_API_KEY", "present")
    monkeypatch.setattr(gemini, "generate", lambda *args: pytest.fail("external request"))
    farm = {"state": "Punjab", "crop": "wheat", "acres": 5, "choices": ["mulch"]}
    for lang, prompt in [("en", "next season"), ("hi", "अगले मौसम"), ("te", "వచ్చే సీజన్")]:
        answer = client.post("/api/advisor", json={"prompt": prompt, "lang": lang, "farm": farm}).json()
        scene = client.post("/api/director/scenario", json={
            **farm, "language": lang, "playerHistorySummary": "mulch"
        }).json()
        assert answer["source"] == scene["source"] == "offline"
        assert scene["featuredAlternatives"][0] == "bio_decomposer"
        assert scene["introStory"].endswith(answer["answer"])
        assert gemini.safe_text(answer["answer"], lang)
    small = client.post("/api/director/scenario", json={"acres": 1}).json()
    assert small["featuredAlternatives"][0] == "mulch"
