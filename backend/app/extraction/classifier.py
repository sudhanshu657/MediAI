import re
from app.schemas.extraction import ReportType

_REPORT_SIGNATURES: dict[ReportType, list[str]] = {
    ReportType.CBC: [
        "complete blood count",
        "cbc",
        "haemoglobin",
        "hemoglobin",
        "rbc count",
        "wbc count",
        "total leukocyte",
        "platelet",
        "hematocrit",
        "pcv",
        "mcv",
        "mch",
        "mchc",
        "neutrophils",
        "lymphocytes",
    ],
    ReportType.LFT: [
        "liver function test",
        "lft",
        "bilirubin",
        "sgot",
        "sgpt",
        "ast",
        "alt",
        "alkaline phosphatase",
        "alp",
        "total protein",
        "albumin",
        "globulin",
        "ggt",
    ],
    ReportType.KFT: [
        "kidney function test",
        "renal function test",
        "kft",
        "rft",
        "creatinine",
        "blood urea",
        "urea",
        "bun",
        "uric acid",
        "egfr",
        "sodium",
        "potassium",
        "chloride",
    ],
    ReportType.LIPID_PROFILE: [
        "lipid profile",
        "total cholesterol",
        "hdl cholesterol",
        "ldl cholesterol",
        "vldl",
        "triglycerides",
        "cholesterol / hdl",
        "non-hdl",
    ],
    ReportType.MICROBIOLOGY: [
        "respiratory analysis",
        "culture & sensitivity",
        "microscopic examination",
        "sputum",
        "organism isolated",
        "antibiotic",
        "sensitive",
        "resistant",
        "afb",
        "genexpert",
        "fungal culture",
    ],
}


def classify_report(text: str) -> tuple[ReportType, float]:
    """Classify the laboratory report type based on extracted text."""
    if not text or not text.strip():
        return ReportType.UNKNOWN, 0.0

    normalized = re.sub(r"\s+", " ", text.lower())
    scores: dict[ReportType, int] = {}

    for report_type, keywords in _REPORT_SIGNATURES.items():
        hits = 0
        for kw in keywords:
            pattern = rf"\b{re.escape(kw)}\b"
            if re.search(pattern, normalized):
                # Give header/panel names extra weight
                hits += 3 if kw in {
                    "complete blood count",
                    "liver function test",
                    "kidney function test",
                    "renal function test",
                    "lipid profile",
                    "respiratory analysis",
                    "culture & sensitivity",
                } else 1
        scores[report_type] = hits

    best_type = max(scores, key=lambda k: scores[k])
    best_score = scores[best_type]
    if best_score == 0:
        return ReportType.UNKNOWN, 0.0

    total_score = sum(scores.values())
    dominance = best_score / total_score if total_score > 0 else 0.0
    confidence = min(0.99, round(0.45 + 0.35 * dominance + min(best_score, 6) * 0.03, 2))
    return best_type, confidence
