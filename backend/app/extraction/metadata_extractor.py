import re
from typing import Optional
from app.schemas.extraction import PageContent, PatientInfo


def extract_patient_info(pages: list[PageContent]) -> PatientInfo:
    """Extract patient and laboratory header metadata separately from test parameters."""
    if not pages:
        return PatientInfo()

    text = "\n".join(p.text for p in pages[:2])
    patient_name: Optional[str] = None
    age: Optional[str] = None
    sex: Optional[str] = None
    report_date: Optional[str] = None
    laboratory_name: Optional[str] = None

    for line in text.splitlines():
        stripped = line.strip()
        if not stripped:
            continue

        if not laboratory_name and any(
            kw in stripped.lower()
            for kw in ("laboratory", "labs", "pathology", "diagnostics", "medical center")
        ):
            laboratory_name = re.sub(r"\s{2,}.*$", "", stripped).strip(" :-")

        if not patient_name:
            m = re.search(
                r"(?:Patient\s*Name|Name)\s*[:\-]?\s*([A-Za-z][A-Za-z\.\s]{2,40}?)(?:\s{2,}|Sample|Order|Patient\s*ID|$)",
                stripped,
                re.IGNORECASE,
            )
            if m:
                candidate = m.group(1).strip(" :-")
                if candidate.lower() not in {"test", "result", "male", "female"}:
                    patient_name = candidate

        if not age or not sex:
            m = re.search(
                r"(?:Age\s*/?\s*(?:Sex|Gender)|Age)\s*[:\-]?\s*(\d{1,3}\s*(?:Years?|Yrs?|Y)?)\s*(?:/\s*(Male|Female|M|F|Other))?",
                stripped,
                re.IGNORECASE,
            )
            if m:
                age = age or m.group(1).strip()
                if m.group(2):
                    sex_raw = m.group(2).strip().upper()
                    sex = {"M": "Male", "F": "Female"}.get(sex_raw, m.group(2).strip().title())

        if not report_date:
            m = re.search(
                r"(?:Report\s*Date|Reported\s*On|Date)\s*[:\-]?\s*(\d{1,2}[\s/\-][A-Za-z0-9]{2,9}[\s/\-]\d{2,4})",
                stripped,
                re.IGNORECASE,
            )
            if m:
                report_date = m.group(1).strip()

    return PatientInfo(
        patient_name=patient_name,
        age=age,
        sex=sex,
        report_date=report_date,
        laboratory_name=laboratory_name,
    )
