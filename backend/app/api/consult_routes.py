from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.database import get_db
from app.db.models import Consultation, ConsultationReport, Doctor, Message
from app.schemas.consult import (
    ConsultEndResponse,
    ConsultHistoryResponse,
    ConsultMessageOut,
    ConsultReportOut,
    ConsultStartRequest,
    ConsultStartResponse,
    ConsultationSummaryOut,
    ConsultTurnResponse,
    DoctorOut,
)
from app.services.ai_provider import get_ai_provider
from app.services.emergency import EMERGENCY_MESSAGE, check_emergency
from app.services.pdf_service import render_consultation_report_pdf
from app.services.report_store import get_pdf_output_path
from app.utils.rate_limiter import SlidingWindowRateLimiter

consult_router = APIRouter(tags=["Instant Doctor"])

_turn_limiter = SlidingWindowRateLimiter(
    max_requests=get_settings().turn_rate_limit_per_minute,
    window_seconds=60,
)


def _to_summary(consult: Consultation) -> ConsultationSummaryOut:
    return ConsultationSummaryOut(
        id=consult.id,
        patient_id=consult.patient_id,
        doctor_id=consult.doctor_id,
        doctor_name=consult.doctor.name,
        doctor_specialty=consult.doctor.specialty,
        doctor_image_url=consult.doctor.image_url,
        status=consult.status,
        started_at=consult.started_at,
        ended_at=consult.ended_at,
    )


@consult_router.get("/doctors", response_model=list[DoctorOut])
def list_doctors(db: Session = Depends(get_db)) -> list[DoctorOut]:
    doctors = db.query(Doctor).order_by(Doctor.id.asc()).all()
    return [DoctorOut.model_validate(d) for d in doctors]


@consult_router.post("/consult/start", response_model=ConsultStartResponse)
def start_consultation(
    payload: ConsultStartRequest,
    db: Session = Depends(get_db),
) -> ConsultStartResponse:
    doctor = db.query(Doctor).filter(Doctor.id == payload.doctor_id).first()
    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not found.",
        )

    consult = Consultation(
        patient_id=payload.patient_id.strip(),
        doctor_id=doctor.id,
        status="active",
    )
    db.add(consult)
    db.commit()
    db.refresh(consult)

    return ConsultStartResponse(
        id=consult.id,
        doctor_id=consult.doctor_id,
        patient_id=consult.patient_id,
        status=consult.status,
        started_at=consult.started_at,
    )


@consult_router.post("/consult/{consultation_id}/turn", response_model=ConsultTurnResponse)
async def consultation_turn(
    consultation_id: str,
    text: Optional[str] = Form(default=None),
    audio: Optional[UploadFile] = File(default=None),
    db: Session = Depends(get_db),
) -> ConsultTurnResponse:
    consult = db.query(Consultation).filter(Consultation.id == consultation_id).first()
    if not consult:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Consultation not found.",
        )
    if consult.status == "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Consultation has already ended.",
        )

    _turn_limiter.check(consult.patient_id)

    ai_provider = get_ai_provider()
    patient_text = (text or "").strip()

    if audio is not None:
        audio_bytes = await audio.read()
        if not audio_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded audio recording is empty.",
            )
        if len(audio_bytes) > 15 * 1024 * 1024:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="Audio recording exceeds 15 MB limit.",
            )
        try:
            patient_text = await ai_provider.speech_to_text(
                audio_bytes=audio_bytes,
                filename=audio.filename or "recording.webm",
                content_type=audio.content_type or "audio/webm",
            )
        except RuntimeError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=str(exc),
            ) from exc
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Speech-to-text failed: {exc}",
            ) from exc

    if not patient_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not extract speech or text. Please try speaking again.",
        )

    # 1. Emergency check BEFORE calling the LLM
    is_emergency, _ = check_emergency(patient_text)
    if is_emergency:
        consult.status = "escalated"
        db.add(Message(consultation_id=consult.id, role="patient", text=patient_text))
        db.add(Message(consultation_id=consult.id, role="doctor", text=EMERGENCY_MESSAGE))
        db.commit()
        return ConsultTurnResponse(
            emergency=True,
            message=EMERGENCY_MESSAGE,
            patientText=patient_text,
            reply=EMERGENCY_MESSAGE,
            audio=None,
        )

    # 2. Load last 20 messages for context
    recent_messages = (
        db.query(Message)
        .filter(Message.consultation_id == consult.id)
        .order_by(Message.created_at.desc())
        .limit(20)
        .all()
    )
    history = [
        {"role": m.role, "text": m.text} for m in reversed(recent_messages)
    ]

    reply_text = await ai_provider.chat_reply(
        doctor_name=consult.doctor.name,
        specialty=consult.doctor.specialty,
        system_prompt=consult.doctor.system_prompt,
        history=history,
        patient_text=patient_text,
    )
    audio_b64 = await ai_provider.text_to_speech(
        text=reply_text,
        voice=consult.doctor.voice,
    )

    db.add(Message(consultation_id=consult.id, role="patient", text=patient_text))
    db.add(Message(consultation_id=consult.id, role="doctor", text=reply_text))
    db.commit()

    return ConsultTurnResponse(
        emergency=False,
        patientText=patient_text,
        reply=reply_text,
        audio=audio_b64,
    )


@consult_router.post("/consult/{consultation_id}/end", response_model=ConsultEndResponse)
async def end_consultation(
    consultation_id: str,
    db: Session = Depends(get_db),
) -> ConsultEndResponse:
    consult = db.query(Consultation).filter(Consultation.id == consultation_id).first()
    if not consult:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Consultation not found.",
        )

    if consult.status != "escalated":
        consult.status = "completed"
    consult.ended_at = datetime.now(timezone.utc)

    transcript = [{"role": m.role, "text": m.text} for m in consult.messages]
    ai_provider = get_ai_provider()
    report_dict = await ai_provider.generate_consultation_report(
        specialty=consult.doctor.specialty,
        status=consult.status,
        transcript=transcript,
    )

    existing_report = (
        db.query(ConsultationReport)
        .filter(ConsultationReport.consultation_id == consult.id)
        .first()
    )
    if existing_report:
        existing_report.report_json = json.dumps(report_dict)
    else:
        db.add(
            ConsultationReport(
                consultation_id=consult.id,
                report_json=json.dumps(report_dict),
            )
        )
    db.commit()

    return ConsultEndResponse(
        consultation_id=consult.id,
        status=consult.status,
        report=report_dict,
    )


@consult_router.get("/consult/{consultation_id}/history", response_model=ConsultHistoryResponse)
def get_consultation_history(
    consultation_id: str,
    db: Session = Depends(get_db),
) -> ConsultHistoryResponse:
    consult = db.query(Consultation).filter(Consultation.id == consultation_id).first()
    if not consult:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Consultation not found.",
        )

    return ConsultHistoryResponse(
        consultation=_to_summary(consult),
        messages=[ConsultMessageOut.model_validate(m) for m in consult.messages],
    )


@consult_router.get("/consult/{consultation_id}/report", response_model=ConsultReportOut)
def get_consultation_report(
    consultation_id: str,
    db: Session = Depends(get_db),
) -> ConsultReportOut:
    report_row = (
        db.query(ConsultationReport)
        .filter(ConsultationReport.consultation_id == consultation_id)
        .first()
    )
    if not report_row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Report not generated for this consultation yet.",
        )

    return ConsultReportOut(
        consultation_id=report_row.consultation_id,
        report=json.loads(report_row.report_json),
        created_at=report_row.created_at,
    )


@consult_router.get("/consult/{consultation_id}/report/pdf")
def download_consultation_report_pdf(
    consultation_id: str,
    db: Session = Depends(get_db),
) -> FileResponse:
    consult = db.query(Consultation).filter(Consultation.id == consultation_id).first()
    if not consult or not consult.report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Consultation report not found.",
        )
    pdf_path = get_pdf_output_path(f"consult_{consultation_id}")
    render_consultation_report_pdf(
        doctor_name=consult.doctor.name,
        specialty=consult.doctor.specialty,
        status=consult.status,
        report=json.loads(consult.report.report_json),
        output_path=pdf_path,
    )
    return FileResponse(
        path=str(pdf_path),
        media_type="application/pdf",
        filename=f"medico_consultation_{Path(consultation_id).name[:8]}.pdf",
    )


@consult_router.get(
    "/patients/{patient_id}/consultations",
    response_model=list[ConsultationSummaryOut],
)
def list_patient_consultations(
    patient_id: str,
    db: Session = Depends(get_db),
) -> list[ConsultationSummaryOut]:
    rows = (
        db.query(Consultation)
        .filter(Consultation.patient_id == patient_id)
        .order_by(Consultation.started_at.desc())
        .all()
    )
    return [_to_summary(c) for c in rows]
