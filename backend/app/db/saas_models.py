"""SQLAlchemy ORM models for the Medico SaaS Appointment Platform.

Maps 1:1 to `backend/sql/001_saas_schema.sql` using native PostgreSQL ENUMs
(`create_type=False`) and `GENERATED ALWAYS AS IDENTITY` primary keys.

Existing AI Doctor tables (`doctors`, `consultations`, `messages`, `reports`)
remain untouched in `app.db.models`.
"""

from datetime import date, datetime, time, timezone
from decimal import Decimal
import enum

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Identity,
    Index,
    Integer,
    Numeric,
    SmallInteger,
    String,
    Text,
    Time,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


# ---------------------------------------------------------------------------
# Python Enums matching PostgreSQL ENUM types in 001_saas_schema.sql
# ---------------------------------------------------------------------------


class UserRole(str, enum.Enum):
    PATIENT = "PATIENT"
    DOCTOR = "DOCTOR"
    ADMIN = "ADMIN"


class GenderType(str, enum.Enum):
    MALE = "MALE"
    FEMALE = "FEMALE"
    OTHER = "OTHER"


class DoctorConsultationType(str, enum.Enum):
    IN_CLINIC = "IN_CLINIC"
    VIDEO = "VIDEO"
    BOTH = "BOTH"


class AppointmentConsultationType(str, enum.Enum):
    IN_CLINIC = "IN_CLINIC"
    VIDEO = "VIDEO"


class AppointmentStatus(str, enum.Enum):
    PENDING = "PENDING"
    CONFIRMED = "CONFIRMED"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"
    NO_SHOW = "NO_SHOW"


class PaymentStatus(str, enum.Enum):
    UNPAID = "UNPAID"
    PAID = "PAID"
    REFUNDED = "REFUNDED"


class PaymentMethod(str, enum.Enum):
    CARD = "CARD"
    UPI = "UPI"
    NETBANKING = "NETBANKING"
    CASH = "CASH"


class PaymentTxnStatus(str, enum.Enum):
    SUCCESS = "SUCCESS"
    FAILED = "FAILED"
    REFUNDED = "REFUNDED"


# Reusable SAEnum definitions (create_type=False since Neon migration owns DDL)
_user_role_enum = SAEnum(UserRole, name="user_role", create_type=False)
_gender_enum = SAEnum(GenderType, name="gender_type", create_type=False)
_doctor_consult_enum = SAEnum(
    DoctorConsultationType, name="doctor_consultation_type", create_type=False
)
_appt_consult_enum = SAEnum(
    AppointmentConsultationType, name="appointment_consultation_type", create_type=False
)
_appt_status_enum = SAEnum(AppointmentStatus, name="appointment_status", create_type=False)
_payment_status_enum = SAEnum(PaymentStatus, name="payment_status", create_type=False)
_payment_method_enum = SAEnum(PaymentMethod, name="payment_method", create_type=False)
_payment_txn_status_enum = SAEnum(
    PaymentTxnStatus, name="payment_txn_status", create_type=False
)


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------


class Clinic(Base):
    __tablename__ = "clinics"

    id: Mapped[int] = mapped_column(Integer, Identity(always=True), primary_key=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    address: Mapped[str] = mapped_column(Text, nullable=False)
    city: Mapped[str] = mapped_column(String(100), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(25), nullable=True)
    email: Mapped[str | None] = mapped_column(String(150), nullable=True)
    latitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6), nullable=True)
    longitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )

    users: Mapped[list["User"]] = relationship(back_populates="clinic")
    doctor_profiles: Mapped[list["DoctorProfile"]] = relationship(back_populates="clinic")
    appointments: Mapped[list["Appointment"]] = relationship(back_populates="clinic")


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, Identity(always=True), primary_key=True)
    clinic_id: Mapped[int | None] = mapped_column(
        ForeignKey("clinics.id", ondelete="SET NULL"), nullable=True
    )
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(150), nullable=False, unique=True)
    phone: Mapped[str | None] = mapped_column(String(25), nullable=True, unique=True)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    role: Mapped[UserRole] = mapped_column(
        _user_role_enum, nullable=False, default=UserRole.PATIENT
    )
    profile_pic_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    date_of_birth: Mapped[date | None] = mapped_column(Date, nullable=True)
    gender: Mapped[GenderType | None] = mapped_column(_gender_enum, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )

    clinic: Mapped["Clinic | None"] = relationship(back_populates="users")
    doctor_profile: Mapped["DoctorProfile | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    patient_appointments: Mapped[list["Appointment"]] = relationship(
        back_populates="patient", foreign_keys="Appointment.patient_id"
    )
    payments: Mapped[list["Payment"]] = relationship(back_populates="patient")
    medical_records: Mapped[list["MedicalRecord"]] = relationship(
        back_populates="patient", foreign_keys="MedicalRecord.patient_id"
    )
    reviews: Mapped[list["Review"]] = relationship(
        back_populates="patient", foreign_keys="Review.patient_id"
    )


class Specialty(Base):
    __tablename__ = "specialties"

    id: Mapped[int] = mapped_column(Integer, Identity(always=True), primary_key=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    icon_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    doctor_profiles: Mapped[list["DoctorProfile"]] = relationship(
        back_populates="specialty"
    )


class DoctorProfile(Base):
    __tablename__ = "doctor_profiles"
    __table_args__ = (
        CheckConstraint("experience_years >= 0", name="chk_doc_exp_nonneg"),
        CheckConstraint("consultation_fee >= 0", name="chk_doc_fee_nonneg"),
        CheckConstraint(
            "rating_avg >= 0.0 AND rating_avg <= 5.0", name="chk_doc_rating_range"
        ),
        CheckConstraint("total_reviews >= 0", name="chk_doc_reviews_nonneg"),
        Index(
            "idx_doctor_profiles_search",
            "specialty_id",
            "consultation_type",
            "rating_avg",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, Identity(always=True), primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    specialty_id: Mapped[int] = mapped_column(
        ForeignKey("specialties.id", ondelete="RESTRICT"), nullable=False
    )
    clinic_id: Mapped[int] = mapped_column(
        ForeignKey("clinics.id", ondelete="RESTRICT"), nullable=False
    )
    bio: Mapped[str | None] = mapped_column(Text, nullable=True)
    qualifications: Mapped[str] = mapped_column(String(255), nullable=False)
    experience_years: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    consultation_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    consultation_type: Mapped[DoctorConsultationType] = mapped_column(
        _doctor_consult_enum, nullable=False, default=DoctorConsultationType.BOTH
    )
    is_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    rating_avg: Mapped[Decimal] = mapped_column(
        Numeric(2, 1), nullable=False, default=Decimal("0.0")
    )
    total_reviews: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    user: Mapped["User"] = relationship(back_populates="doctor_profile")
    specialty: Mapped["Specialty"] = relationship(back_populates="doctor_profiles")
    clinic: Mapped["Clinic"] = relationship(back_populates="doctor_profiles")
    schedules: Mapped[list["DoctorSchedule"]] = relationship(
        back_populates="doctor", cascade="all, delete-orphan"
    )
    appointments: Mapped[list["Appointment"]] = relationship(back_populates="doctor")
    medical_records: Mapped[list["MedicalRecord"]] = relationship(
        back_populates="doctor"
    )
    reviews: Mapped[list["Review"]] = relationship(back_populates="doctor")


class DoctorSchedule(Base):
    __tablename__ = "doctor_schedules"
    __table_args__ = (
        CheckConstraint("day_of_week BETWEEN 0 AND 6", name="chk_schedule_dow"),
        CheckConstraint(
            "slot_duration_mins BETWEEN 10 AND 120", name="chk_schedule_duration"
        ),
        CheckConstraint("end_time > start_time", name="chk_schedule_time_order"),
    )

    id: Mapped[int] = mapped_column(Integer, Identity(always=True), primary_key=True)
    doctor_id: Mapped[int] = mapped_column(
        ForeignKey("doctor_profiles.id", ondelete="CASCADE"), nullable=False
    )
    day_of_week: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    slot_duration_mins: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    is_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    doctor: Mapped["DoctorProfile"] = relationship(back_populates="schedules")


class Appointment(Base):
    __tablename__ = "appointments"
    __table_args__ = (
        CheckConstraint("ends_at > starts_at", name="chk_appointment_time_order"),
        CheckConstraint("fee_amount >= 0", name="chk_appointment_fee_nonneg"),
        Index(
            "idx_appointments_patient_schedule",
            "patient_id",
            "starts_at",
            "status",
        ),
        Index(
            "idx_appointments_doctor_schedule",
            "doctor_id",
            "starts_at",
            "status",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, Identity(always=True), primary_key=True)
    appointment_code: Mapped[str] = mapped_column(
        String(32), nullable=False, unique=True
    )
    patient_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    doctor_id: Mapped[int] = mapped_column(
        ForeignKey("doctor_profiles.id", ondelete="RESTRICT"), nullable=False
    )
    clinic_id: Mapped[int] = mapped_column(
        ForeignKey("clinics.id", ondelete="RESTRICT"), nullable=False
    )
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    consultation_type: Mapped[AppointmentConsultationType] = mapped_column(
        _appt_consult_enum, nullable=False
    )
    meeting_link: Mapped[str | None] = mapped_column(Text, nullable=True)
    patient_brief: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[AppointmentStatus] = mapped_column(
        _appt_status_enum, nullable=False, default=AppointmentStatus.PENDING
    )
    payment_status: Mapped[PaymentStatus] = mapped_column(
        _payment_status_enum, nullable=False, default=PaymentStatus.UNPAID
    )
    fee_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )

    patient: Mapped["User"] = relationship(
        back_populates="patient_appointments", foreign_keys=[patient_id]
    )
    doctor: Mapped["DoctorProfile"] = relationship(back_populates="appointments")
    clinic: Mapped["Clinic"] = relationship(back_populates="appointments")
    payments: Mapped[list["Payment"]] = relationship(back_populates="appointment")
    medical_records: Mapped[list["MedicalRecord"]] = relationship(
        back_populates="appointment", cascade="all, delete-orphan"
    )
    review: Mapped["Review | None"] = relationship(
        back_populates="appointment", uselist=False, cascade="all, delete-orphan"
    )


class Payment(Base):
    __tablename__ = "payments"
    __table_args__ = (CheckConstraint("amount >= 0", name="chk_payment_amount_nonneg"),)

    id: Mapped[int] = mapped_column(Integer, Identity(always=True), primary_key=True)
    appointment_id: Mapped[int] = mapped_column(
        ForeignKey("appointments.id", ondelete="RESTRICT"), nullable=False
    )
    patient_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    transaction_id: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    payment_method: Mapped[PaymentMethod] = mapped_column(
        _payment_method_enum, nullable=False
    )
    status: Mapped[PaymentTxnStatus] = mapped_column(
        _payment_txn_status_enum, nullable=False, default=PaymentTxnStatus.SUCCESS
    )
    paid_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )

    appointment: Mapped["Appointment"] = relationship(back_populates="payments")
    patient: Mapped["User"] = relationship(back_populates="payments")


class MedicalRecord(Base):
    __tablename__ = "medical_records"

    id: Mapped[int] = mapped_column(Integer, Identity(always=True), primary_key=True)
    appointment_id: Mapped[int] = mapped_column(
        ForeignKey("appointments.id", ondelete="CASCADE"), nullable=False
    )
    patient_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    doctor_id: Mapped[int] = mapped_column(
        ForeignKey("doctor_profiles.id", ondelete="RESTRICT"), nullable=False
    )
    diagnosis: Mapped[str | None] = mapped_column(Text, nullable=True)
    prescription_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    report_pdf_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )

    appointment: Mapped["Appointment"] = relationship(back_populates="medical_records")
    patient: Mapped["User"] = relationship(
        back_populates="medical_records", foreign_keys=[patient_id]
    )
    doctor: Mapped["DoctorProfile"] = relationship(back_populates="medical_records")


class Review(Base):
    __tablename__ = "reviews"
    __table_args__ = (
        CheckConstraint("rating BETWEEN 1 AND 5", name="chk_review_rating"),
    )

    id: Mapped[int] = mapped_column(Integer, Identity(always=True), primary_key=True)
    appointment_id: Mapped[int] = mapped_column(
        ForeignKey("appointments.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    patient_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    doctor_id: Mapped[int] = mapped_column(
        ForeignKey("doctor_profiles.id", ondelete="CASCADE"), nullable=False
    )
    rating: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )

    appointment: Mapped["Appointment"] = relationship(back_populates="review")
    patient: Mapped["User"] = relationship(
        back_populates="reviews", foreign_keys=[patient_id]
    )
    doctor: Mapped["DoctorProfile"] = relationship(back_populates="reviews")
