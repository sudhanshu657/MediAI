from pathlib import Path
import uuid
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse

from app.api.dependencies import verify_internal_api_key
from app.config import get_settings
from app.extraction.classifier import classify_report
from app.extraction.metadata_extractor import extract_patient_info
from app.extraction.parameter_extractor import extract_parameters
from app.llm.explainer import generate_report_explanation
from app.medical_engine.validator import validate_parameters
from app.parsers.liteparse_parser import get_document_parser
from app.schemas.extraction import (
    ExtractedParameter,
    ExtractionMetadata,
    ExtractionResponse,
    PageContent,
    ReportExplanation,
    ReportType,
    ReportUploadResponse,
    UploadInfo,
    ValidationSummary,
)
from app.services.pdf_service import render_personalized_pdf
from app.services.report_store import (
    delete_report_record,
    get_pdf_output_path,
    get_report_record,
    save_report_record,
)
from app.utils.file_validation import (
    ALLOWED_MIME_TYPES,
    has_valid_magic_bytes,
    is_allowed_extension,
)

router = APIRouter()


@router.get("/health", tags=["Health"])
@router.get("/api/v1/health", tags=["Health"])
def health_check() -> dict[str, str]:
    settings = get_settings()
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "ocr_backend": settings.ocr_backend,
    }


async def _validate_and_parse_file(
    file: UploadFile,
    *,
    persist_file: bool,
) -> tuple[UploadInfo, list[PageContent], str, str, list[str]]:
    settings = get_settings()
    content_type = (file.content_type or "").lower()
    original_name = file.filename or "report"

    if content_type not in ALLOWED_MIME_TYPES or not is_allowed_extension(original_name):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type '{content_type}'. Allowed: PDF, JPG, JPEG, PNG.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    if len(raw_bytes) > settings.max_file_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum size of {settings.max_file_size_mb} MB.",
        )

    if not has_valid_magic_bytes(raw_bytes, content_type):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="File content does not match its declared PDF or image format.",
        )

    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    file_id = str(uuid.uuid4())
    ext = Path(original_name).suffix.lower() or ALLOWED_MIME_TYPES[content_type]
    stored_filename = f"{file_id}{ext}"
    stored_path = upload_dir / stored_filename
    stored_path.write_bytes(raw_bytes)

    try:
        parser = get_document_parser()
        parsed = parser.parse(stored_path, content_type)
    finally:
        if not persist_file:
            stored_path.unlink(missing_ok=True)

    upload_info = UploadInfo(
        fileId=file_id,
        storedFilename=stored_filename,
        originalFilename=original_name,
        mimeType=content_type,
        sizeBytes=len(raw_bytes),
        pdfDownloadUrl=f"/api/v1/reports/{file_id}/download" if persist_file else None,
    )
    return upload_info, parsed.pages, parsed.parser_used, parsed.ocr_backend, parsed.warnings


async def _run_full_pipeline(
    file: UploadFile,
    *,
    persist_file: bool,
) -> tuple[UploadInfo, ExtractionResponse]:
    upload_info, pages, parser_used, ocr_backend, warnings = await _validate_and_parse_file(
        file, persist_file=persist_file
    )

    full_text = "\n".join(p.text for p in pages)
    report_type, report_type_conf = classify_report(full_text)
    patient_info = extract_patient_info(pages)
    raw_parameters, unreadable_sections = extract_parameters(pages)
    validated_parameters, validation_summary = validate_parameters(raw_parameters)
    explanation = await generate_report_explanation(
        report_type, validated_parameters, validation_summary
    )

    if validated_parameters:
        overall_confidence = round(
            sum(p.confidence for p in validated_parameters) / len(validated_parameters), 2
        )
    elif pages:
        overall_confidence = round(
            sum(p.confidence for p in pages) / len(pages) * 0.5, 2
        )
    else:
        overall_confidence = 0.0

    extraction = ExtractionResponse(
        report_type=report_type,
        report_type_confidence=report_type_conf,
        overall_confidence=overall_confidence,
        patient_info=patient_info,
        parameters=validated_parameters,
        validation=validation_summary,
        explanation=explanation,
        pages=pages,
        unreadable_sections=unreadable_sections,
        metadata=ExtractionMetadata(
            filename=upload_info.originalFilename,
            mime_type=upload_info.mimeType,
            file_size_bytes=upload_info.sizeBytes,
            page_count=len(pages),
            parser_used=parser_used,
            ocr_backend=ocr_backend,
            warnings=warnings + validation_summary.warnings,
        ),
    )
    return upload_info, extraction


@router.post(
    "/api/v1/reports/upload",
    response_model=ReportUploadResponse,
    tags=["Reports"],
)
async def upload_and_extract_report(
    report: UploadFile = File(...),
) -> ReportUploadResponse:
    """Full pipeline: validate, parse, extract, validate ranges, generate explanation, and store."""
    upload_info, extraction = await _run_full_pipeline(report, persist_file=True)
    record = ReportUploadResponse(
        success=True,
        upload=upload_info,
        extraction=extraction,
    )
    save_report_record(record)
    return record


@router.post("/api/v1/reports/parse", tags=["Pipeline"])
async def parse_only(file: UploadFile = File(...)) -> dict:
    upload_info, pages, parser_used, ocr_backend, warnings = await _validate_and_parse_file(
        file, persist_file=False
    )
    return {
        "filename": upload_info.originalFilename,
        "parser_used": parser_used,
        "ocr_backend": ocr_backend,
        "warnings": warnings,
        "pages": [p.model_dump() for p in pages],
    }


@router.post("/api/v1/reports/validate", tags=["Pipeline"])
async def validate_only(parameters: list[ExtractedParameter]) -> dict:
    validated, summary = validate_parameters(parameters)
    return {
        "parameters": [p.model_dump() for p in validated],
        "validation": summary.model_dump(),
    }


@router.post("/api/v1/reports/explain", response_model=ReportExplanation, tags=["Pipeline"])
async def explain_only(
    report_type: ReportType,
    parameters: list[ExtractedParameter],
) -> ReportExplanation:
    validated, summary = validate_parameters(parameters)
    return await generate_report_explanation(report_type, validated, summary)


@router.post("/api/v1/reports/generate-pdf", tags=["Reports"])
async def generate_pdf_from_extraction(extraction: ExtractionResponse) -> FileResponse:
    report_id = str(uuid.uuid4())
    pdf_path = get_pdf_output_path(report_id)
    render_personalized_pdf(extraction, pdf_path)
    return FileResponse(
        path=str(pdf_path),
        media_type="application/pdf",
        filename="mediscan_personalized_report.pdf",
    )


@router.get("/api/v1/reports/{report_id}", response_model=ReportUploadResponse, tags=["Reports"])
async def get_report_by_id(report_id: str) -> ReportUploadResponse:
    record = get_report_record(report_id)
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")
    return record


@router.get("/api/v1/reports/{report_id}/download", tags=["Reports"])
async def download_personalized_pdf(report_id: str) -> FileResponse:
    record = get_report_record(report_id)
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")
    pdf_path = get_pdf_output_path(report_id)
    if not pdf_path.exists():
        render_personalized_pdf(record.extraction, pdf_path)
    return FileResponse(
        path=str(pdf_path),
        media_type="application/pdf",
        filename=f"{Path(record.upload.originalFilename).stem}_medico_summary.pdf",
    )


@router.delete("/api/v1/reports/{report_id}", tags=["Reports"])
async def delete_report_by_id(report_id: str) -> dict[str, bool]:
    deleted = delete_report_record(report_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")
    return {"success": True, "deleted": True}


@router.post(
    "/api/v1/extract",
    response_model=ExtractionResponse,
    dependencies=[Depends(verify_internal_api_key)],
    tags=["Extraction"],
)
async def extract_medical_report(file: UploadFile = File(...)) -> ExtractionResponse:
    """Internal extraction endpoint protected by X-Internal-API-Key."""
    _, extraction = await _run_full_pipeline(file, persist_file=False)
    return extraction
