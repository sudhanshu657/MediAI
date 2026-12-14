import re
from typing import Optional

EMERGENCY_KEYWORDS: tuple[str, ...] = (
    "chest pain",
    "can't breathe",
    "cant breathe",
    "cannot breathe",
    "unconscious",
    "stroke",
    "face drooping",
    "heavy bleeding",
    "seizure",
    "poison",
    "suicide",
    "overdose",
    "seene me dard",
    "saans nahi",
    "behosh",
    "daura",
    "zeher",
)

EMERGENCY_MESSAGE = "Call 108 or 112 now or go to the nearest hospital"


def check_emergency(text: str) -> tuple[bool, Optional[str]]:
    """Check patient message for emergency red-flag keywords before calling any LLM."""
    if not text:
        return False, None
    normalized = re.sub(r"\s+", " ", text.lower()).strip()
    for kw in EMERGENCY_KEYWORDS:
        if kw in normalized:
            return True, kw
    return False, None
