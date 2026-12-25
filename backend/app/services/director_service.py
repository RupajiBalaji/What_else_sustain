import json
import re
from typing import Optional

from ..config.settings import settings
from ..models.schemas import ScenarioDirectorRequest, ScenarioDirectorResponse
from . import gemini
from .offline_farm import GUIDE, recommendation

APPROVED_REASON_IDS = [
    "short_window",
    "high_labor_cost",
    "no_machinery",
    "traditional_habit",
]

APPROVED_HINT_IDS = [
    "hint_soil_moisture",
    "hint_baling_income",
    "hint_decomposer_spray",
    "hint_happy_seeder",
]

APPROVED_EVENT_IDS = [
    "early_frost",
    "diesel_hike",
    "subsidy_active",
    "air_quality_alert",
]

APPROVED_OPTION_KEYS = [
    "happy_seeder",
    "bale_sell",
    "mulch",
    "bio_decomposer",
]

# Regional village names and localized hints based on sourced agronomic facts
REGIONAL_DEFAULTS = {
    "Punjab": {
        "villageName": "Rupnagar",
        "introStory": {
            "en": "Harvest across Punjab is complete. Heavy combine harvesters have left tall standing stubble across your field.",
            "te": "పంజాబ్ అంతటా పంట కోత పూర్తయింది. భారీ కంబైన్ హార్వెస్టర్ల వలన పొలంలో ఎత్తైన గడ్డి మొద్దులు మిగిలాయి.",
            "hi": "पंजाब भर में धान की कटाई पूरी हो चुकी है। कंबाइन हार्वेस्टर से खेत में खड़ी पराली बची है।"
        },
        "whyPeopleBurnHere": "short_window",
        "featuredAlternatives": ["happy_seeder", "bale_sell", "mulch", "bio_decomposer"],
        "localHint": "hint_happy_seeder",
        "eventSuggestion": "early_frost"
    },
    "Haryana": {
        "villageName": "Karnal",
        "introStory": {
            "en": "Winter sowing looms across Haryana. Custom hiring centres for seeders have waiting queues.",
            "te": "హర్యానాలో శీతాకాల పంటల విత్తే సమయం దగ్గరపడింది. సీడర్ యంత్రాల కేంద్రాల్లో రైతుల రద్దీ ఉంది.",
            "hi": "हरियाणा में रबी बुवाई का समय आ गया है। हैप्पी सीडर केंद्रों पर कतारें लगी हैं।"
        },
        "whyPeopleBurnHere": "no_machinery",
        "featuredAlternatives": ["happy_seeder", "bale_sell", "mulch", "bio_decomposer"],
        "localHint": "hint_baling_income",
        "eventSuggestion": "diesel_hike"
    },
    "Uttar Pradesh": {
        "villageName": "Meerut",
        "introStory": {
            "en": "Western Uttar Pradesh fields are dense with residue. The local biomass plant is actively contracting bales.",
            "te": "పశ్చిమ ఉత్తరప్రదేశ్‌లో గడ్డి వ్యర్థాలు పేరుకుపోయాయి. స్థానిక బయోమాస్ ప్లాంట్ గడ్డి కట్టలను కొనుగోలు చేస్తోంది.",
            "hi": "पश्चिमी उत्तर प्रदेश के खेतों में भारी अवशेष हैं। स्थानीय बायोमास प्लांट पराली खरीद रहा है।"
        },
        "whyPeopleBurnHere": "high_labor_cost",
        "featuredAlternatives": ["bale_sell", "bio_decomposer", "happy_seeder", "mulch"],
        "localHint": "hint_decomposer_spray",
        "eventSuggestion": "subsidy_active"
    },
    "UP": {
        "villageName": "Meerut",
        "introStory": {
            "en": "Western Uttar Pradesh fields are dense with residue. The local biomass plant is actively contracting bales.",
            "te": "పశ్చిమ ఉత్తరప్రదేశ్‌లో గడ్డి వ్యర్థాలు పేరుకుపోయాయి. స్థానిక బయోమాస్ ప్లాంట్ గడ్డి కట్టలను కొనుగోలు చేస్తోంది.",
            "hi": "पश्चिमी उत्तर प्रदेश के खेतों में भारी अवशेष हैं। स्थानीय बायोमास प्लांट पराली खरीद रहा है।"
        },
        "whyPeopleBurnHere": "high_labor_cost",
        "featuredAlternatives": ["bale_sell", "bio_decomposer", "happy_seeder", "mulch"],
        "localHint": "hint_decomposer_spray",
        "eventSuggestion": "subsidy_active"
    },
    "Telangana": {
        "villageName": "Warangal",
        "introStory": {
            "en": "Paddy harvest across Telangana has left extensive straw rows. Soil moisture retention is vital before the summer heat.",
            "te": "తెలంగాణలో వరి కోతల తర్వాత గడ్డి వరుసలు మిగిలాయి. వేసవి ఎండలకు ముందు నేలలో తేమను నిలపడం ఎంతో ముఖ్యం.",
            "hi": "तेलंगाना में धान की कटाई के बाद खेतों में पुआल फैला है। गर्मियों से पहले मिट्टी की नमी बचाना जरूरी है।"
        },
        "whyPeopleBurnHere": "traditional_habit",
        "featuredAlternatives": ["mulch", "bio_decomposer", "bale_sell", "happy_seeder"],
        "localHint": "hint_soil_moisture",
        "eventSuggestion": "air_quality_alert"
    },
    "Andhra Pradesh": {
        "villageName": "Tenali",
        "introStory": {
            "en": "Coastal Andhra delta fields have concluded harvest. Managing straw without smoke protects nearby aquaculture ponds.",
            "te": "కోస్తా ఆంధ్ర డెల్టా పొలాల్లో కోతలు పూర్తయ్యాయి. పొగ రాకుండా గడ్డిని నిర్వహించడం సమీపంలోని రొయ్యల చెరువులకు రక్షణ.",
            "hi": "तटीय आंध्र के डेल्टा खेतों में फसल कट चुकी है। बिना धुएं के पुआल प्रबंधन जलीय तालाबों की सुरक्षा करता है।"
        },
        "whyPeopleBurnHere": "short_window",
        "featuredAlternatives": ["mulch", "bale_sell", "bio_decomposer", "happy_seeder"],
        "localHint": "hint_soil_moisture",
        "eventSuggestion": "subsidy_active"
    }
}

ALLOWED_VERIFIED_NUMBERS = {
    "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "15", "20", "25",
    "1200", "1500", "2500", "3000", "3500", "9000", "12000"
}


def check_digit_leak(text: str, allowed_numbers: Optional[set] = None) -> bool:
    """
    Scans text for any numeric digits.
    Returns True if an unauthorized/invented digit leak is detected, False if clean.
    Section 7.2 rule: The director never writes invented digits itself.
    """
    if not text:
        return False
    allowed = allowed_numbers if allowed_numbers is not None else ALLOWED_VERIFIED_NUMBERS
    found_digits = re.findall(r"\b\d+(?:\.\d+)?\b", text)
    for digit in found_digits:
        # Check integer or stripped float form
        clean_d = digit.rstrip("0").rstrip(".") if "." in digit else digit
        if digit not in allowed and clean_d not in allowed:
            return True  # Leak detected!
    return False


def get_deterministic_offline_scenario(
    state: str, crop: str, acres: float, language: str = "en", history: str = ""
) -> ScenarioDirectorResponse:
    """Generates schema-compliant, verified deterministic scenario without LLM."""
    reg_key = "Punjab"
    for k in REGIONAL_DEFAULTS.keys():
        if k.lower() in state.lower():
            reg_key = k
            break
    data = REGIONAL_DEFAULTS[reg_key]
    lang = language if language in gemini.LANGUAGES else "en"
    choice, advice = recommendation(reg_key, crop, acres, history.split(","), lang)
    first = "bio_decomposer" if choice == "compost" else choice
    options = [first] + [item for item in data["featuredAlternatives"] if item != first]
    return ScenarioDirectorResponse(
        introStory=f"{reg_key} · {advice}",
        whyPeopleBurnHere=data["whyPeopleBurnHere"],
        featuredAlternatives=options,
        localHint=GUIDE["hints"][choice],
        villageName=data["villageName"],
        eventSuggestion=data["eventSuggestion"],
        source="offline",
    )


HINT_BY_CHOICE = dict(zip(APPROVED_OPTION_KEYS, [
    "hint_happy_seeder", "hint_baling_income", "hint_soil_moisture", "hint_decomposer_spray",
]))
PROPERTIES = {
    "introStory": {"type": "STRING"},
    "whyPeopleBurnHere": {"type": "STRING", "enum": APPROVED_REASON_IDS},
    "featuredAlternatives": {"type": "ARRAY", "items": {"type": "STRING", "enum": APPROVED_OPTION_KEYS}},
    "eventSuggestion": {"type": "STRING", "enum": APPROVED_EVENT_IDS},
}
SCHEMA = {"type": "OBJECT", "properties": PROPERTIES, "required": list(PROPERTIES)}


async def direct_scenario(req: ScenarioDirectorRequest) -> ScenarioDirectorResponse:
    lang = req.language if req.language in gemini.LANGUAGES else "en"
    context = gemini.farm_data(req.state, req.crop, req.acres, req.season,
                               (req.playerHistorySummary or "").split(","))
    context["language"] = lang
    fallback = get_deterministic_offline_scenario(
        req.state, req.crop, req.acres, lang, req.playerHistorySummary or ""
    )
    if not settings.get_gemini_keys():
        return fallback
    key = gemini.cache_key("director", context)
    hit = gemini.cached(key)
    if hit:
        return hit
    instruction = (
        f"Write introStory in {gemini.LANGUAGES[lang]} in native script, under 280 characters. "
        "Create a fictional post-harvest decision for this farm. Explain why the first option "
        "fits the crop, region, plot size or recent choices. Never state quantities, numbers "
        "even in words, prices, statistics or guaranteed outcomes. Do not invent local programs. "
        "Order all four approved alternatives exactly once. After repeated burning prioritize "
        "a low-cost alternative. Otherwise suggest a useful untried method when appropriate. "
        "Use bio_decomposer for compost. Keep enum identifiers unchanged."
    )
    raw = await gemini.generate(instruction, context, SCHEMA)
    try:
        data = json.loads(raw)
        options = data["featuredAlternatives"]
        intro = data["introStory"].strip()
        if (not isinstance(options, list) or sorted(options) != sorted(APPROVED_OPTION_KEYS)
                or data["whyPeopleBurnHere"] not in APPROVED_REASON_IDS
                or data["eventSuggestion"] not in APPROVED_EVENT_IDS
                or not gemini.safe_text(intro, lang) or len(intro) > 280):
            return fallback
        result = ScenarioDirectorResponse(
            introStory=intro, whyPeopleBurnHere=data["whyPeopleBurnHere"],
            featuredAlternatives=options, localHint=HINT_BY_CHOICE[options[0]],
            villageName=fallback.villageName, eventSuggestion=data["eventSuggestion"],
            source="gemini",
        )
    except (TypeError, ValueError, KeyError, AttributeError):
        return fallback
    return gemini.remember(key, result)
