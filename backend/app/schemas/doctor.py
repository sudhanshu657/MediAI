from datetime import datetime, time
from decimal import Decimal
from pydantic import BaseModel, Field

from app.db.saas_models import (
    AppointmentConsultationType,
    AppointmentStatus,
    DoctorConsultationType,
    PaymentMethod,
    PaymentStatus,
    PaymentTxnStatus,
)


class DoctorDashboardKpisOut(BaseModel):
    todays_appointments: int
    pending_requests: int
    completed_visits: int
    monthly_earnings: Decimal


class DoctorAppointmentItemOut(BaseModel):
    id: int
    appointment_code: str
    patient_id: int
    patient_name: str
    patient_email: str
    patient_phone: str | None = None
    starts_at: datetime
    ends_at: datetime
    consultation_type: AppointmentConsultationType
    meeting_link: str | None = None
    patient_brief: str | None = None
    status: AppointmentStatus
    payment_status: PaymentStatus
    fee_amount: Decimal
    has_record: bool = False


class DoctorDashboardResponse(BaseModel):
    doctor_id: int
    doctor_name: str
    specialty_name: str
    clinic_name: str
    kpis: DoctorDashboardKpisOut
    todays_queue: list[DoctorAppointmentItemOut] = Field(default_factory=list)


class DoctorStatusUpdateRequest(BaseModel):
    status: AppointmentStatus


class DoctorScheduleSlotOut(BaseModel):
    id: int
    day_of_week: int
    start_time: time
    end_time: time
    slot_duration_mins: int
    is_available: bool


class DoctorScheduleResponse(BaseModel):
    doctor_id: int
    consultation_type: DoctorConsultationType
    schedules: list[DoctorScheduleSlotOut] = Field(default_factory=list)


class DoctorScheduleSlotInput(BaseModel):
    day_of_week: int = Field(ge=0, le=6)
    start_time: time
    end_time: time
    slot_duration_mins: int = Field(default=30, ge=10, le=120)
    is_available: bool = True


class DoctorScheduleUpdateRequest(BaseModel):
    consultation_type: DoctorConsultationType
    schedules: list[DoctorScheduleSlotInput]


class DoctorAppointmentsListResponse(BaseModel):
    appointments: list[DoctorAppointmentItemOut] = Field(default_factory=list)
    video_count: int = 0
    in_clinic_count: int = 0


class DoctorMedicalRecordOut(BaseModel):
    id: int
    appointment_id: int
    diagnosis: str | None = None
    prescription_notes: str | None = None
    report_pdf_url: str | None = None
    created_at: datetime


class DoctorAppointmentRecordContextOut(BaseModel):
    appointment: DoctorAppointmentItemOut
    patient_gender: str | None = None
    patient_dob: str | None = None
    existing_record: DoctorMedicalRecordOut | None = None
    previous_visits: list[DoctorAppointmentItemOut] = Field(default_factory=list)


class DoctorMedicalRecordUpsertRequest(BaseModel):
    diagnosis: str = Field(min_length=2, max_length=2000)
    prescription_notes: str = Field(min_length=2, max_length=4000)
    report_pdf_url: str | None = Field(default=None, max_length=500)


class DoctorPayoutItemOut(BaseModel):
    id: int
    appointment_code: str
    patient_name: str
    amount: Decimal
    payment_method: PaymentMethod
    status: PaymentTxnStatus
    paid_at: datetime


class DoctorProfileEarningsResponse(BaseModel):
    doctor_id: int
    full_name: str
    email: str
    phone: str | None = None
    specialty_name: str
    clinic_name: str
    clinic_address: str
    qualifications: str
    experience_years: int
    consultation_fee: Decimal
    consultation_type: DoctorConsultationType
    bio: str | None = None
    is_verified: bool
    rating_avg: Decimal
    total_reviews: int
    total_earnings_ytd: Decimal
    pending_payout: Decimal
    recent_payouts: list[DoctorPayoutItemOut] = Field(default_factory=list)


class DoctorProfileUpdateRequest(BaseModel):
    qualifications: str = Field(min_length=2, max_length=255)
    experience_years: int = Field(ge=0, le=70)
    consultation_fee: Decimal = Field(ge=0)
    consultation_type: DoctorConsultationType
    bio: str | None = Field(default=None, max_length=2000)
    phone: str | None = Field(default=None, max_length=25)
