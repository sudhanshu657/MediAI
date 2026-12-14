from pathlib import Path
from typing import Optional
import json

from app.config import get_settings
from app.schemas.extraction import ReportUploadResponse


def _store_dir() -> Path:
    path = Path(get_settings().upload_dir).parent / "reports"
    path.mkdir(parents=True, exist_ok=True)
    return path


def save_report_record(record: ReportUploadResponse) -> None:
    target = _store_dir() / f"{record.upload.fileId}.json"
    target.write_text(record.model_dump_json(indent=2), encoding="utf-8")


def get_report_record(report_id: str) -> Optional[ReportUploadResponse]:
    # Sanitize report_id to prevent path traversal
    safe_id = Path(report_id).name
    target = _store_dir() / f"{safe_id}.json"
    if not target.exists():
        return None
    data = json.loads(target.read_text(encoding="utf-8"))
    return ReportUploadResponse.model_validate(data)


def get_pdf_output_path(report_id: str) -> Path:
    safe_id = Path(report_id).name
    pdf_dir = Path(get_settings().upload_dir).parent / "generated_pdfs"
    pdf_dir.mkdir(parents=True, exist_ok=True)
    return pdf_dir / f"{safe_id}_mediscan_summary.pdf"


def delete_report_record(report_id: str) -> bool:
    """Delete a stored report JSON, its uploaded source file, and any generated PDF."""
    safe_id = Path(report_id).name
    record_path = _store_dir() / f"{safe_id}.json"
    if not record_path.exists():
        return False

    try:
        record = get_report_record(safe_id)
        if record:
            upload_path = Path(get_settings().upload_dir) / Path(record.upload.storedFilename).name
            upload_path.unlink(missing_ok=True)
    except Exception:
        pass

    record_path.unlink(missing_ok=True)
    get_pdf_output_path(safe_id).unlink(missing_ok=True)
    return True
