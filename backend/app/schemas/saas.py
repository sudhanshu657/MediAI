from datetime import date, datetime
from decimal import Decimal
from pydantic import BaseModel, Field

from app.db.saas_models import (
    AppointmentConsultationType,
    AppointmentStatus,
    DoctorConsultationType,
    GenderType,
    PaymentStatus,
)


class SpecialtyOut(BaseModel):
    id: int
    name: str
    description: str | None = None
    icon_url: str | None = None
    doctor_count: int = 0


class ClinicSummaryOut(BaseModel):
    id: int
    name: str
    address: str
    city: str
    phone: str | None = None


class ReviewOut(BaseModel):
    id: int
    appointment_id: int
    patient_name: str
    doctor_id: int
    rating: int
    comment: str | None = None
    is_featured: bool
    created_at: datetime


class DoctorListItemOut(BaseModel):
    id: int
    user_id: int
    full_name: str
    specialty_id: int
    specialty_name: str
    qualifications: str
    experience_years: int
    consultation_fee: Decimal
    consultation_type: DoctorConsultationType
    is_verified: bool
    rating_avg: Decimal
    total_reviews: int
    profile_pic_url: str | None = None
    clinic: ClinicSummaryOut


class DoctorDetailOut(DoctorListItemOut):
    bio: str | None = None
    reviews: list[ReviewOut] = Field(default_factory=list)


class SlotItemOut(BaseModel):
    label: str  # e.g. "09:30 AM"
    starts_at: datetime
    ends_at: datetime
    available: bool


class DoctorSlotsResponse(BaseModel):
    doctor_id: int
    date: date
    slot_duration_mins: int
    morning: list[SlotItemOut] = Field(default_factory=list)
    afternoon: list[SlotItemOut] = Field(default_factory=list)
    evening: list[SlotItemOut] = Field(default_factory=list)


class AppointmentCreateRequest(BaseModel):
    patient_id: int | None = None  # Falls back to demo patient if omitted
    doctor_id: int
    starts_at: datetime
    ends_at: datetime
    consultation_type: AppointmentConsultationType
    patient_brief: str | None = Field(default=None, max_length=1000)


class AppointmentOut(BaseModel):
    id: int
    appointment_code: str
    patient_id: int
    doctor_id: int
    doctor_name: str
    specialty_name: str
    doctor_image_url: str | None = None
    clinic_name: str
    clinic_city: str
    starts_at: datetime
    ends_at: datetime
    consultation_type: AppointmentConsultationType
    meeting_link: str | None = None
    patient_brief: str | None = None
    status: AppointmentStatus
    payment_status: PaymentStatus
    fee_amount: Decimal
    created_at: datetime


class MedicalRecordOut(BaseModel):
    id: int
    appointment_id: int
    doctor_name: str
    diagnosis: str | None = None
    prescription_notes: str | None = None
    report_pdf_url: str | None = None
    created_at: datetime


class DashboardKpisOut(BaseModel):
    upcoming_visits: int
    total_consultations: int
    total_reports: int
    next_appointment_at: datetime | None = None


class DashboardResponse(BaseModel):
    patient_id: int
    patient_name: str
    kpis: DashboardKpisOut
    upcoming_appointments: list[AppointmentOut] = Field(default_factory=list)
    recent_records: list[MedicalRecordOut] = Field(default_factory=list)


class ReviewCreateRequest(BaseModel):
    appointment_id: int
    rating: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=1500)
    is_featured: bool = False


class TestimonialOut(BaseModel):
    id: int
    patient_name: str
    doctor_name: str
    specialty_name: str
    rating: int
    comment: str | None = None
    created_at: datetime


class PatientProfileOut(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str | None = None
    date_of_birth: date | None = None
    gender: GenderType | None = None


class PatientProfileUpdateRequest(BaseModel):
    patient_id: int | None = None
    full_name: str = Field(min_length=2, max_length=150)
    phone: str | None = Field(default=None, max_length=25)
    date_of_birth: date | None = None
    gender: GenderType | None = None
