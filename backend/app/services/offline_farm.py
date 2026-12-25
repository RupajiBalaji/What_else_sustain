"""Game recommendations only. Never modify the simulation or its scores."""
import json
from pathlib import Path

GUIDE = json.loads(Path(__file__).with_name("farm_guidance.json").read_text(encoding="utf8"))


def recommendation(state, crop, acres, choices, lang):
    regional = GUIDE["regions"].get(state, "mulch")
    recent = [c for c in choices if c in GUIDE["action"] or c == "burn"][-3:]
    wheat = crop.lower() == "wheat"
    if recent[-2:] == ["burn", "burn"]:
        reason, option = "burn", "mulch"
    else:
        reason = "wheat" if wheat else "small" if acres <= 2 else "regional"
        preferred = regional if reason == "regional" else "mulch"
        order = [preferred, "mulch", "compost", "bale_sell"]
        if not wheat:
            order.append("happy_seeder")
        option = next((c for c in order if c not in recent), preferred)
        if option != preferred:
            reason = "new"
    text = GUIDE["reason"][reason][lang] + " " + GUIDE["action"][option][lang]
    return option, text
