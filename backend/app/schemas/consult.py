from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class DoctorOut(BaseModel):
    id: int
    name: str
    specialty: str
    image_url: str
    voice: str

    model_config = {"from_attributes": True}


class ConsultStartRequest(BaseModel):
    doctor_id: int
    patient_id: str = Field(..., min_length=1, max_length=120)


class ConsultStartResponse(BaseModel):
    id: str
    doctor_id: int
    patient_id: str
    status: str
    started_at: datetime


class ConsultMessageOut(BaseModel):
    id: int
    role: str
    text: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ConsultationSummaryOut(BaseModel):
    id: str
    patient_id: str
    doctor_id: int
    doctor_name: str
    doctor_specialty: str
    doctor_image_url: str
    status: str
    started_at: datetime
    ended_at: Optional[datetime] = None


class ConsultHistoryResponse(BaseModel):
    consultation: ConsultationSummaryOut
    messages: list[ConsultMessageOut]


class ConsultReportOut(BaseModel):
    consultation_id: str
    report: dict
    created_at: datetime


class ConsultTurnResponse(BaseModel):
    emergency: bool = False
    message: Optional[str] = None
    patientText: str
    reply: str
    audio: Optional[str] = None


class ConsultEndResponse(BaseModel):
    consultation_id: str
    status: str
    report: dict
