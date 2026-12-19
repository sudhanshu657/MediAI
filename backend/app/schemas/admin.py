import base64
import binascii
from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, Field, field_validator

from app.db.saas_models import (
    AppointmentConsultationType,
    AppointmentStatus,
    DoctorConsultationType,
    PaymentMethod,
    PaymentStatus,
    PaymentTxnStatus,
)


class AdminSpecialtyBreakdownOut(BaseModel):
    specialty_name: str
    appointment_count: int
    percentage: int


class AdminActivityLogOut(BaseModel):
    id: str
    title: str
    detail: str
    timestamp: datetime


class AdminDashboardKpisOut(BaseModel):
    total_doctors: int
    total_patients: int
    todays_appointments: int
    total_revenue: Decimal
    pending_verifications: int


class AdminDashboardResponse(BaseModel):
    admin_name: str
    kpis: AdminDashboardKpisOut
    specialty_breakdown: list[AdminSpecialtyBreakdownOut] = Field(default_factory=list)
    recent_activity: list[AdminActivityLogOut] = Field(default_factory=list)


class AdminClinicItemOut(BaseModel):
    id: int
    name: str
    address: str
    city: str
    phone: str | None = None
    email: str | None = None
    is_active: bool


class AdminClinicCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    address: str = Field(min_length=3, max_length=500)
    city: str = Field(min_length=2, max_length=100)
    phone: str | None = Field(default=None, max_length=25)
    email: str | None = Field(default=None, max_length=150)


class AdminSpecialtyItemOut(BaseModel):
    id: int
    name: str


class AdminDoctorAccountOut(BaseModel):
    doctor_id: int
    user_id: int
    full_name: str
    email: str
    phone: str | None = None
    profile_pic_url: str | None = None
    specialty_id: int
    specialty_name: str
    clinic_id: int
    clinic_name: str
    qualifications: str
    experience_years: int
    consultation_fee: Decimal
    consultation_type: DoctorConsultationType
    is_active: bool
    is_verified: bool
    rating_avg: Decimal
    total_reviews: int
    created_at: datetime


class AdminDoctorsDirectoryResponse(BaseModel):
    doctors: list[AdminDoctorAccountOut] = Field(default_factory=list)
    specialties: list[AdminSpecialtyItemOut] = Field(default_factory=list)
    clinics: list[AdminClinicItemOut] = Field(default_factory=list)


class AdminCreateDoctorRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: str = Field(min_length=5, max_length=150)
    phone: str | None = Field(default=None, max_length=25)
    password: str = Field(min_length=6, max_length=128)
    specialty_id: int
    clinic_id: int
    qualifications: str = Field(min_length=2, max_length=255)
    experience_years: int = Field(default=1, ge=0, le=70)
    consultation_fee: Decimal = Field(default=Decimal("50.00"), ge=0)
    consultation_type: DoctorConsultationType = DoctorConsultationType.BOTH
    bio: str | None = Field(default=None, max_length=2000)
    profile_pic_url: str | None = Field(default=None, max_length=3_000_000)

    @field_validator("profile_pic_url")
    @classmethod
    def validate_png_profile_pic(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            return None

        if cleaned.lower().startswith("data:"):
            prefix = "data:image/png;base64,"
            if not cleaned.lower().startswith(prefix):
                raise ValueError("Doctor image must be in PNG format.")
            b64_part = cleaned[len(prefix) :]
            if not b64_part:
                raise ValueError("Doctor PNG image data is empty.")
            try:
                raw = base64.b64decode(b64_part, validate=True)
            except (binascii.Error, ValueError) as exc:
                raise ValueError("Invalid base64 encoding for doctor PNG image.") from exc
            if len(raw) > 2 * 1024 * 1024:
                raise ValueError("Doctor PNG image must be 2 MB or smaller.")
            if not raw.startswith(b"\x89PNG\r\n\x1a\n"):
                raise ValueError("Uploaded file is not a valid PNG image.")
            return f"{prefix}{b64_part}"

        path_part = cleaned.split("?", 1)[0].split("#", 1)[0].lower()
        if (cleaned.startswith("/") or cleaned.startswith("http://") or cleaned.startswith("https://")) and path_part.endswith(".png"):
            return cleaned
        raise ValueError("Doctor image must be a PNG data URL or a .png image URL.")


class AdminDoctorStatusUpdateRequest(BaseModel):
    is_active: bool | None = None
    is_verified: bool | None = None


class AdminDoctorResetPasswordRequest(BaseModel):
    new_password: str = Field(min_length=6, max_length=128)


class AdminAppointmentItemOut(BaseModel):
    id: int
    appointment_code: str
    patient_name: str
    patient_email: str
    doctor_name: str
    specialty_name: str
    clinic_id: int
    clinic_name: str
    starts_at: datetime
    ends_at: datetime
    consultation_type: AppointmentConsultationType
    status: AppointmentStatus
    payment_status: PaymentStatus
    fee_amount: Decimal


class AdminClinicLoadOut(BaseModel):
    clinic_id: int
    clinic_name: str
    todays_count: int


class AdminGlobalAppointmentsResponse(BaseModel):
    appointments: list[AdminAppointmentItemOut] = Field(default_factory=list)
    clinic_loads: list[AdminClinicLoadOut] = Field(default_factory=list)
    clinics: list[AdminClinicItemOut] = Field(default_factory=list)


class AdminAppointmentStatusRequest(BaseModel):
    status: AppointmentStatus


class AdminClinicRevenueOut(BaseModel):
    clinic_id: int
    clinic_name: str
    city: str
    active_doctors: int
    total_consultations: int
    revenue_generated: Decimal
    is_active: bool


class AdminTransactionLedgerOut(BaseModel):
    id: int
    appointment_code: str
    patient_name: str
    doctor_name: str
    amount: Decimal
    payment_method: PaymentMethod
    status: PaymentTxnStatus
    paid_at: datetime


class AdminAnalyticsResponse(BaseModel):
    total_revenue: Decimal
    paid_revenue: Decimal
    unpaid_revenue: Decimal
    active_clinics: int
    clinic_breakdown: list[AdminClinicRevenueOut] = Field(default_factory=list)
    transactions: list[AdminTransactionLedgerOut] = Field(default_factory=list)


class AdminUserItemOut(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str | None = None
    is_active: bool
    created_at: datetime


class AdminCreateUserRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: str = Field(min_length=5, max_length=150)
    phone: str | None = Field(default=None, max_length=25)
    password: str = Field(min_length=6, max_length=128)


class AdminUserStatusRequest(BaseModel):
    is_active: bool
