from pathlib import Path
import pymupdf
import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import app

FIXTURES_DIR = Path(__file__).parent / "fixtures"
SYNTHETIC_CBC_PDF = FIXTURES_DIR / "synthetic_cbc_report.pdf"


def _ensure_synthetic_cbc_pdf() -> Path:
    FIXTURES_DIR.mkdir(parents=True, exist_ok=True)
    doc = pymupdf.open()
    page = doc.new_page()
    lines = [
        "SYNTHETIC DIAGNOSTIC LABORATORY (TEST DATA ONLY)",
        "Report Type: Complete Blood Count (CBC)",
        "Patient: Synthetic Patient   Age/Sex: 32Y / F",
        "",
        "Test Name              Result   Unit       Reference Range   Flag",
        "Hemoglobin             10.5     g/dL       12.0 - 16.0       Low",
        "WBC Count              7.2      K/uL       4.0 - 11.0        Normal",
        "Platelet Count         470      K/uL       150 - 450         High",
        "MCV                    88.0     fL         80.0 - 100.0",
        "RDW                    14.1     %",
        "MediScan AI test fixture - synthetic data only Page 1",
    ]
    y = 72
    for line in lines:
        page.insert_text((50, y), line, fontsize=11, fontname="cour")
        y += 20
    doc.save(str(SYNTHETIC_CBC_PDF))
    doc.close()
    return SYNTHETIC_CBC_PDF


@pytest.fixture(scope="module")
def client() -> TestClient:
    return TestClient(app)


def test_health_endpoints(client: TestClient) -> None:
    for path in ("/health", "/api/v1/health"):
        response = client.get(path)
        assert response.status_code == 200
        body = response.json()
        assert body["status"] == "ok"
        assert body["ocr_backend"] == "ocria-nano"


def test_extract_requires_internal_api_key(client: TestClient) -> None:
    pdf_path = _ensure_synthetic_cbc_pdf()
    with pdf_path.open("rb") as fh:
        response = client.post(
            "/api/v1/extract",
            files={"file": ("synthetic_cbc_report.pdf", fh, "application/pdf")},
        )
    assert response.status_code == 401


def test_extract_rejects_unsupported_mime(client: TestClient) -> None:
    settings = get_settings()
    response = client.post(
        "/api/v1/extract",
        headers={"X-Internal-API-Key": settings.internal_api_key},
        files={"file": ("notes.txt", b"hello world", "text/plain")},
    )
    assert response.status_code == 415


def test_upload_rejects_empty_file(client: TestClient) -> None:
    response = client.post(
        "/api/v1/reports/upload",
        files={"report": ("empty.pdf", b"", "application/pdf")},
    )
    assert response.status_code == 400


def test_upload_rejects_spoofed_magic_bytes(client: TestClient) -> None:
    response = client.post(
        "/api/v1/reports/upload",
        files={"report": ("fake.pdf", b"NOT_A_PDF_HEADER", "application/pdf")},
    )
    assert response.status_code == 415


def test_upload_and_extract_synthetic_cbc_pdf(client: TestClient) -> None:
    settings = get_settings()
    pdf_path = _ensure_synthetic_cbc_pdf()

    with pdf_path.open("rb") as fh:
        response = client.post(
            "/api/v1/reports/upload",
            files={"report": ("synthetic_cbc_report.pdf", fh, "application/pdf")},
        )

    assert response.status_code == 200
    payload = response.json()
    assert payload["success"] is True
    assert payload["upload"]["originalFilename"] == "synthetic_cbc_report.pdf"

    # Clean up persisted upload file from test run
    stored = Path(settings.upload_dir) / payload["upload"]["storedFilename"]
    stored.unlink(missing_ok=True)

    data = payload["extraction"]
    assert data["report_type"] == "CBC"
    assert data["report_type_confidence"] > 0.7
    assert data["metadata"]["page_count"] == 1
    assert data["metadata"]["parser_used"] in {"liteparse", "pymupdf+pdfplumber"}

    by_name = {p["name"]: p for p in data["parameters"]}
    assert "Hemoglobin" in by_name
    assert by_name["Hemoglobin"]["value"] == 10.5
    assert by_name["Hemoglobin"]["unit"] == "g/dL"
    assert by_name["Hemoglobin"]["reference_range"]["low"] == 12.0
    assert by_name["Hemoglobin"]["reference_range"]["high"] == 16.0
    assert by_name["Hemoglobin"]["status"] == "low"
    assert by_name["Hemoglobin"]["page_number"] == 1

    assert by_name["WBC Count"]["status"] == "normal"
    assert by_name["Platelet Count"]["status"] == "high"
    # RDW has no printed reference range -> must be marked review_required, never invented
    assert by_name["RDW"]["status"] == "review_required"

    # Verify validation, explanation, and downloadable PDF generation
    assert data["validation"]["total_parameters"] >= 5
    assert data["explanation"]["overview"]
    assert data["explanation"]["human_summary"]["summary_paragraph"]
    assert data["explanation"]["human_summary"]["precautions_paragraph"]
    assert data["explanation"]["human_summary"]["diet_paragraph"]
    assert len(data["explanation"]["parameter_explanations"]) >= 1

    report_id = payload["upload"]["fileId"]
    get_res = client.get(f"/api/v1/reports/{report_id}")
    assert get_res.status_code == 200

    pdf_res = client.get(f"/api/v1/reports/{report_id}/download")
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"].startswith("application/pdf")
    assert pdf_res.content[:4] == b"%PDF"

    del_res = client.delete(f"/api/v1/reports/{report_id}")
    assert del_res.status_code == 200
    assert del_res.json()["deleted"] is True
    assert client.get(f"/api/v1/reports/{report_id}").status_code == 404


def test_respiratory_microbiology_layout_extraction() -> None:
    from app.extraction.classifier import classify_report
    from app.extraction.parameter_extractor import extract_parameters
    from app.schemas.extraction import PageContent, ReportType

    sample_text = """
    Al Noor Medical Laboratory
    Date of Birth        21 May 2001                                      Ref. Doctor              Dr. Ahmed Khalid
    RESPIRATORY ANALYSIS REPORT
    1. MICROSCOPIC EXAMINATION
    Test                                       Result                                    Reference Range
    Color                                      Yellowish                                 Yellowish / White
    WBC (White Blood Cells)                    15-20//HPF                                0-5 /HPF
    2. CULTURE & SENSITIVITY
    Penicillin                                 ≤ 0.06                                    Sensitive
    Erythromycin                               ≥ 8                                       Resistant
    3. ADDITIONAL TESTS
    AFB (Acid Fast Bacilli)                    Negative                                  Negative
    """

    report_type, _ = classify_report(sample_text)
    assert report_type == ReportType.MICROBIOLOGY

    pages = [
        PageContent(
            page_number=1,
            text=sample_text,
            extraction_method="liteparse+ocria-nano",
            confidence=0.94,
        )
    ]
    params, _ = extract_parameters(pages)
    by_name = {p.name: p for p in params}

    assert "Date of Birth" not in by_name
    assert by_name["Color"].raw_value == "Yellowish"
    assert by_name["WBC (White Blood Cells)"].raw_value == "15-20//HPF"
    assert by_name["Penicillin"].value == 0.06
    assert by_name["Penicillin"].status == "normal"
    assert by_name["Erythromycin"].value == 8.0
    assert by_name["Erythromycin"].status == "high"
    assert by_name["AFB (Acid Fast Bacilli)"].status == "normal"


def test_filters_out_lab_headers_urls_phones_and_methods() -> None:
    from app.extraction.parameter_extractor import extract_parameters
    from app.schemas.extraction import PageContent

    noisy_text = """
    DRLOGY PATHOLOGY LAB      6      0123456789 0912345678
    Accurate                  Caring   Instant
    Yashvi M. Patel           Sample Collected At:
    John Doe                  25Y      2026-09-27
    Laboratory Address        123      2025-789
    AST (SGOT)                45.00    U/L     15.00 - 40.00
    IFCC                      0.00     U/L     - 73.00
    Albumin                   4.50     g/dL    3.20 - 4.80
    AST: ALT Ratio            2.50     High
    (DMLT, BMLT)              (MD, Pathologist)   (MD, Pathologist)
    www.drlogy.com            Sample Collection   © 0123456789
    """

    pages = [
        PageContent(
            page_number=1,
            text=noisy_text,
            extraction_method="liteparse_text",
            confidence=0.95,
        )
    ]
    params, _ = extract_parameters(pages)
    names = {p.name for p in params}

    assert "AST (SGOT)" in names
    assert "Albumin" in names
    assert "AST: ALT Ratio" in names
    assert "DRLOGY PATHOLOGY LAB" not in names
    assert "Accurate" not in names
    assert "Yashvi M. Patel" not in names
    assert "John Doe" not in names
    assert "Laboratory Address" not in names
    assert "IFCC" not in names
    assert "(DMLT, BMLT)" not in names
    assert "www.drlogy.com" not in names


