import re
from typing import Optional
from app.schemas.extraction import (
    ExtractedParameter,
    PageContent,
    ParameterStatus,
    ReferenceRange,
)

# Common lab units pattern (ordered longest-first to avoid partial matches)
_UNIT_PATTERN = (
    r"(?:"
    r"10\^\d+/[uµ]?L|x10\^\d+/[uµ]?L|×10[³\^]?\d*/[uµ]?L|10\*3/[uµ]?l|10\*6/[uµ]?l|"
    r"million/cumm|million/cu\.?mm|million/mm3|mill/cumm|mill/cu\.?mm|cells/cumm|"
    r"thou/[uµ]L|K/[uµ]L|M/[uµ]L|mL/min/1\.73m2|mEq/L|mmol/L|"
    r"mg/dL|g/dL|U/L|IU/L|ng/mL|pg/mL|[uµ]g/dL|/{1,2}HPF|fL|pg|%|gm%|g%|/cumm|/mm3"
    r")"
)

_REF_PATTERN = (
    r"(?:"
    r"\d+(?:\.\d+)?\s*(?:-|–|to)\s*\d+(?:\.\d+)?(?:\s*/{1,2}HPF)?|"
    r"[<>≤≥]=?\s*\d+(?:\.\d+)?"
    r")"
)

# 1. Numeric/inequality row: "Hemoglobin   10.5   g/dL   12.0 - 16.0" or "Penicillin   ≤ 0.06   Sensitive"
_NUMERIC_TABULAR_REGEX = re.compile(
    rf"^\s*"
    rf"(?P<name>[A-Za-z][A-Za-z0-9\s/:\-\(\),\.]+?)\s{{2,}}"
    rf"(?P<value>(?:[<>≤≥]=?\s*)?\d+(?:\.\d+)?)"
    rf"(?:\s+(?P<rest>.*))?"
    rf"\s*$",
    re.IGNORECASE,
)

# 2. Key: Value format: "Hemoglobin: 10.5 g/dL (12.0 - 16.0)"
_COLON_ROW_REGEX = re.compile(
    rf"^\s*"
    rf"(?P<name>[A-Za-z][A-Za-z0-9\s/\-\(\),\.]+?)\s*:\s*"
    rf"(?P<value>(?:[<>≤≥]=?\s*)?\d+(?:\.\d+)?)"
    rf"(?:\s+(?P<rest>.*))?"
    rf"\s*$",
    re.IGNORECASE,
)

# 3. Single-space row that explicitly has a recognized lab unit
_SINGLE_SPACE_UNIT_REGEX = re.compile(
    rf"^\s*"
    rf"(?P<name>[A-Za-z][A-Za-z0-9\s/:\-\(\),\.]+?)\s+"
    rf"(?P<value>(?:[<>≤≥]=?\s*)?\d+(?:\.\d+)?)\s*"
    rf"(?P<rest>{_UNIT_PATTERN}(?:\s+.*)?)"
    rf"\s*$",
    re.IGNORECASE,
)

_UNIT_SEARCH = re.compile(rf"({_UNIT_PATTERN})", re.IGNORECASE)
_REF_SEARCH = re.compile(rf"({_REF_PATTERN})", re.IGNORECASE)

_SKIP_HEADERS = {
    "test",
    "test name",
    "parameter",
    "investigation",
    "result",
    "value",
    "unit",
    "units",
    "reference range",
    "biological ref",
    "bio ref interval",
    "normal range",
    "method",
    "antibiotic",
    "interpretation",
    "patient",
    "age",
    "sex",
    "gender",
    "date",
    "page",
    "sample",
    "report",
    "lab no",
    "collected",
    "impression",
    # Assay / calculation methods that appear on wrapped sub-lines
    "ifcc",
    "calculated",
    "photometry",
    "spectrophotometry",
    "enzymatic",
    "colorimetric",
    "kinetic",
    "diazo",
    "bcg",
    "biuret",
    "microscopic",
    "accurate",
    "caring",
    "instant",
}

_NON_PARAMETER_SUBSTRINGS = (
    "page ",
    "test fixture",
    "synthetic data",
    "patient name",
    "patient id",
    "order id",
    "sample id",
    "sample type",
    "sample collected",
    "sample collection",
    "barcode",
    "date of birth",
    "dob",
    "report date",
    "registration",
    "age / sex",
    "age/sex",
    "age / gender",
    "age/gender",
    "referred by",
    "ref. doctor",
    "ref doctor",
    "collected on",
    "collection date",
    "receive date",
    "reported on",
    "lab no",
    "lab technician",
    "consultant pathologist",
    "md, pathologist",
    "pathology lab",
    "dmlt",
    "bmlt",
    "printed on",
    "end of report",
    "electronically generated",
    "laboratory report",
    "laboratory address",
    "hospital",
    "clinic",
    "medical center",
    "diagnostics",
    "address",
    "street",
    "avenue",
    "lane",
    "building",
    "pincode",
    "diagnosis center",
    "phone",
    "email",
    "website",
    "www.",
    "http",
    ".com",
    ".in",
    ".org",
    "©",
    "floor",
    "tower",
    "road",
    "sector",
    "iso ",
    "cin:",
)

_CLINICAL_QUALITATIVE_TOKENS = {
    "sensitive",
    "resistant",
    "intermediate",
    "negative",
    "positive",
    "not seen",
    "no growth",
    "absent",
    "present",
    "few",
    "many",
    "none",
    "clear",
    "mucoid",
    "purulent",
    "yellowish",
    "white",
    "reactive",
    "non-reactive",
}

_FLAG_WORDS = {"high", "low", "normal", "borderline", "abnormal"}


def _parse_reference_range(raw_ref: Optional[str]) -> Optional[ReferenceRange]:
    if not raw_ref:
        return None
    cleaned = raw_ref.strip()
    if not cleaned:
        return None

    range_match = re.match(
        r"^(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)",
        cleaned,
        re.IGNORECASE,
    )
    if range_match:
        return ReferenceRange(
            low=float(range_match.group(1)),
            high=float(range_match.group(2)),
            raw_text=cleaned,
        )

    upper_match = re.match(r"^[<≤]=?\s*(\d+(?:\.\d+)?)$", cleaned)
    if upper_match:
        return ReferenceRange(
            low=None,
            high=float(upper_match.group(1)),
            raw_text=cleaned,
        )

    lower_match = re.match(r"^[>≥]=?\s*(\d+(?:\.\d+)?)$", cleaned)
    if lower_match:
        return ReferenceRange(
            low=float(lower_match.group(1)),
            high=None,
            raw_text=cleaned,
        )

    return ReferenceRange(low=None, high=None, raw_text=cleaned)


def _evaluate_status(
    value: Optional[float],
    raw_value: str,
    ref: Optional[ReferenceRange],
    explicit_flag: Optional[str] = None,
) -> ParameterStatus:
    """Compare value strictly against the report's printed reference range or interpretation."""
    if ref is not None:
        if value is not None and (ref.low is not None or ref.high is not None):
            if ref.low is not None and value < ref.low:
                return ParameterStatus.LOW
            if ref.high is not None and value > ref.high:
                return ParameterStatus.HIGH
            return ParameterStatus.NORMAL

        if ref.raw_text:
            norm_val = re.sub(r"\s+", " ", raw_value.lower()).strip()
            norm_ref = re.sub(r"\s+", " ", ref.raw_text.lower()).strip()
            if norm_val == norm_ref or norm_ref == "sensitive":
                return ParameterStatus.NORMAL
            if norm_ref in {"resistant", "positive"}:
                return ParameterStatus.HIGH

    if explicit_flag:
        flag = explicit_flag.lower().strip()
        if flag == "low":
            return ParameterStatus.LOW
        if flag == "high":
            return ParameterStatus.HIGH
        if flag == "normal":
            return ParameterStatus.NORMAL

    return ParameterStatus.REVIEW_REQUIRED


def _clean_name(raw_name: str) -> str:
    return re.sub(r"\s+", " ", raw_name.strip(" :|-"))


def _is_non_parameter_line(name: str, full_line: str) -> bool:
    lowered_name = name.lower()
    lowered_line = full_line.lower()
    if len(lowered_name) < 2 or lowered_name in _SKIP_HEADERS:
        return True
    if name.startswith("(") and name.endswith(")"):
        return True
    if any(sub in lowered_line for sub in _NON_PARAMETER_SUBSTRINGS):
        return True
    # Reject phone numbers / long IDs (7+ consecutive digits)
    if re.search(r"\d{7,}", lowered_line):
        return True
    # Reject dates like 12/07/2020 or 2026-09-27
    if re.search(r"\b\d{1,2}/\d{1,2}/\d{2,4}\b", lowered_line):
        return True
    if re.search(r"\b(?:19|20)\d{2}-\d{1,2}-\d{1,2}\b", lowered_line):
        return True
    # Reject age tokens like 25Y, 32 Yrs, 24 Years
    if re.search(r"\b\d{1,3}\s*(?:y|yr|yrs|years?)\b", lowered_line):
        return True
    return False


def _has_clinical_qualitative_signal(text: str) -> bool:
    lowered = text.lower()
    if _UNIT_SEARCH.search(text) or _REF_SEARCH.search(text):
        return True
    return any(tok in lowered for tok in _CLINICAL_QUALITATIVE_TOKENS)


def _extract_qualitative_or_range_columns(
    normalized_line: str,
    raw_line: str,
    page: PageContent,
) -> Optional[ExtractedParameter]:
    """Handle multi-column rows with qualitative values, range values (15-20/HPF), or interpretations."""
    cols = [c.strip() for c in re.split(r"\s{3,}", normalized_line) if c.strip()]
    if len(cols) < 3:
        return None

    name = _clean_name(cols[0])
    if not name or _is_non_parameter_line(name, normalized_line):
        return None
    if re.match(r"^\d+\.\s+[A-Z]", name):
        return None

    raw_val = cols[1]
    ref_raw = cols[2]

    # Require genuine clinical signal so lab headers/taglines/names are never extracted
    if not (_has_clinical_qualitative_signal(raw_val) or _has_clinical_qualitative_signal(ref_raw)):
        return None

    unit_match = _UNIT_SEARCH.search(raw_val)
    unit = unit_match.group(1).strip() if unit_match else None
    ref = _parse_reference_range(ref_raw)

    numeric_val: Optional[float] = None
    cleaned_num = re.sub(r"^[<>≤≥]=?\s*", "", raw_val)
    if re.match(r"^\d+(?:\.\d+)?$", cleaned_num):
        numeric_val = float(cleaned_num)

    status = _evaluate_status(numeric_val, raw_val, ref)
    confidence = round(min(0.95, page.confidence * 0.85), 2)

    return ExtractedParameter(
        name=name,
        value=numeric_val,
        raw_value=raw_val,
        unit=unit,
        reference_range=ref,
        status=status,
        page_number=page.page_number,
        source_text=raw_line,
        confidence=confidence,
    )


def extract_parameters(pages: list[PageContent]) -> tuple[list[ExtractedParameter], list[str]]:
    """Extract structured laboratory parameters from any tabular or key-value report layout."""
    parameters: list[ExtractedParameter] = []
    unreadable_sections: list[str] = []

    for page in pages:
        if not page.text or not page.text.strip():
            unreadable_sections.append(f"Page {page.page_number}: no readable text extracted.")
            continue

        for raw_line in page.text.splitlines():
            line = raw_line.strip()
            if not line or len(line) < 4:
                continue

            normalized_line = re.sub(r"\s*\|\s*", "   ", line).strip()
            if set(normalized_line) <= {"-", "=", "|", " "}:
                continue

            match = (
                _COLON_ROW_REGEX.match(normalized_line)
                or _NUMERIC_TABULAR_REGEX.match(normalized_line)
                or _SINGLE_SPACE_UNIT_REGEX.match(normalized_line)
            )

            if match:
                name = _clean_name(match.group("name"))
                if not name or _is_non_parameter_line(name, normalized_line):
                    continue

                rest = (match.group("rest") or "").strip()
                unit_match = _UNIT_SEARCH.search(rest)
                unit = unit_match.group(1).strip() if unit_match else None

                ref_search_target = rest
                if unit_match:
                    ref_search_target = (
                        rest[: unit_match.start()] + " " + rest[unit_match.end() :]
                    ).strip()

                explicit_flag: Optional[str] = None
                ref_match = _REF_SEARCH.search(ref_search_target)
                if ref_match:
                    ref = _parse_reference_range(ref_match.group(1))
                elif ref_search_target.lower() in _FLAG_WORDS:
                    explicit_flag = ref_search_target
                    ref = None
                elif (
                    ref_search_target
                    and len(ref_search_target.split()) <= 3
                    and _has_clinical_qualitative_signal(ref_search_target)
                ):
                    ref = ReferenceRange(low=None, high=None, raw_text=ref_search_target)
                else:
                    ref = None

                raw_val = match.group("value").strip()
                numeric_str = re.sub(r"^[<>≤≥]=?\s*", "", raw_val)
                try:
                    numeric_val: Optional[float] = float(numeric_str)
                except ValueError:
                    numeric_val = None

                if not unit and not ref and not explicit_flag:
                    continue

                status = _evaluate_status(numeric_val, raw_val, ref, explicit_flag)

                completeness = 0.55
                if numeric_val is not None:
                    completeness += 0.15
                if unit:
                    completeness += 0.15
                if ref and (ref.low is not None or ref.high is not None or ref.raw_text):
                    completeness += 0.15
                confidence = round(min(0.99, page.confidence * completeness), 2)

                parameters.append(
                    ExtractedParameter(
                        name=name,
                        value=numeric_val,
                        raw_value=raw_val,
                        unit=unit,
                        reference_range=ref,
                        status=status,
                        page_number=page.page_number,
                        source_text=line,
                        confidence=confidence,
                    )
                )
                continue

            qual_param = _extract_qualitative_or_range_columns(normalized_line, line, page)
            if qual_param is not None:
                parameters.append(qual_param)

    return parameters, unreadable_sections
