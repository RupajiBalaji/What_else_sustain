"""Shared server-side Gemini transport. Cache only validated responses."""
import asyncio
import hashlib
import json
import re
import time
from typing import List

import httpx

from ..config.settings import settings

LANGUAGES = {"en": "English", "te": "Telugu", "hi": "Hindi"}
CHOICES = {"burn", "happy_seeder", "mulch", "bale_sell", "compost"}
REGIONS = {"Punjab", "Haryana", "Uttar Pradesh", "UP", "Telangana", "Andhra Pradesh"}
_cache = {}
_hourly_gemini_calls: List[float] = []
MAX_GEMINI_CALLS_PER_HOUR = 200
_key_rotation_index = 0


def record_gemini_call() -> bool:
    """Records a Gemini API call and checks against global hourly ceiling (Check 8.1)."""
    now = time.time()
    global _hourly_gemini_calls
    _hourly_gemini_calls = [t for t in _hourly_gemini_calls if now - t < 3600]
    if len(_hourly_gemini_calls) >= MAX_GEMINI_CALLS_PER_HOUR:
        return False
    _hourly_gemini_calls.append(now)
    return True


def get_rotated_gemini_keys() -> List[str]:
    """
    Returns the list of Gemini API keys starting from the current rotation index.
    If multiple free-tier keys are provided, this distributes requests across them
    and allows automatic failover if one key encounters a 429 quota exhaustion.
    """
    global _key_rotation_index
    keys = settings.get_gemini_keys()
    if not keys:
        return []
    
    n = len(keys)
    start = _key_rotation_index % n
    _key_rotation_index = (start + 1) % n
    
    # Return keys starting from current rotated key, followed by the rest
    return [keys[(start + i) % n] for i in range(n)]



def farm_data(state, crop, acres, season, choices):
    return {
        "state": state if state in REGIONS else "unspecified",
        "crop": crop.lower() if crop.lower() in ("paddy", "wheat") else "unspecified",
        "acres": acres, "season": season,
        "recentChoices": [item for item in choices if item in CHOICES][-3:],
    }


def safe_text(text, lang):
    script = {"en": "[A-Za-z]", "te": "[చ-హఅ-ఔ]", "hi": "[अ-ह]"}.get(lang, "[A-Za-z]")
    return (isinstance(text, str) and bool(re.search(script, text))
            and not any(c.isnumeric() or c in "%₹$€£" for c in text))


def cache_key(task, context):
    # Avoid storing raw user questions as keys.
    return hashlib.sha256(json.dumps([settings.GEMINI_MODEL, task, context], sort_keys=True).encode()).digest()


def cached(key):
    entry = _cache.get(key)
    if entry and entry[0] > time.monotonic():
        return entry[1]
    _cache.pop(key, None)


def remember(key, result):
    if len(_cache) >= 256:
        _cache.pop(next(iter(_cache)))
    _cache[key] = time.monotonic() + 600, result
    return result


async def generate(instruction, context, schema=None):
    if not settings.get_gemini_keys():
        return None
    config = {"maxOutputTokens": 1024}
    if schema:
        config.update(responseMimeType="application/json", responseSchema=schema)
    payload = {
        "systemInstruction": {"parts": [{"text": instruction}]},
        "contents": [{"role": "user", "parts": [{"text": json.dumps(context, ensure_ascii=False)}]}],
        "generationConfig": config,
    }
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent"

    async def request():
        async with httpx.AsyncClient(timeout=4.5) as client:
            for key in get_rotated_gemini_keys():
                if not record_gemini_call():
                    return None
                response = await client.post(url, json=payload, headers={"x-goog-api-key": key})
                if response.status_code in (401, 403, 429):
                    continue
                if response.status_code != 200:
                    return None
                candidate = response.json()["candidates"][0]
                if candidate.get("finishReason") != "STOP":
                    return None
                return "".join(part.get("text", "") for part in candidate["content"]["parts"]
                               if not part.get("thought")).strip()

    try:
        return await asyncio.wait_for(request(), timeout=5)
    except (httpx.HTTPError, asyncio.TimeoutError, ImportError, ValueError,
            KeyError, IndexError, TypeError, AttributeError):
        return None
