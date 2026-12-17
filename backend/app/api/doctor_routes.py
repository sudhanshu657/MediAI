from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.api.auth_routes import get_current_user
from app.db.database import get_db
from app.db.saas_models import (
    Appointment,
    AppointmentConsultationType,
    AppointmentStatus,
    DoctorProfile,
    DoctorSchedule,
    MedicalRecord,
    Payment,
    PaymentStatus,
    PaymentTxnStatus,
    User,
    UserRole,
)
from app.schemas.doctor import (
    DoctorAppointmentItemOut,
    DoctorAppointmentRecordContextOut,
    DoctorAppointmentsListResponse,
    DoctorDashboardKpisOut,
    DoctorDashboardResponse,
    DoctorMedicalRecordOut,
    DoctorMedicalRecordUpsertRequest,
    DoctorPayoutItemOut,
    DoctorProfileEarningsResponse,
    DoctorProfileUpdateRequest,
    DoctorScheduleResponse,
    DoctorScheduleSlotOut,
    DoctorScheduleUpdateRequest,
    DoctorStatusUpdateRequest,
)

doctor_router = APIRouter(prefix="/api/v1/doctor", tags=["Doctor Portal"])


def get_current_doctor_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DoctorProfile:
    if current_user.role != UserRole.DOCTOR:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Doctor account required to access the Doctor Portal.",
        )

    profile = db.scalars(
        select(DoctorProfile)
        .options(
            joinedload(DoctorProfile.user),
            joinedload(DoctorProfile.specialty),
            joinedload(DoctorProfile.clinic),
        )
        .where(DoctorProfile.user_id == current_user.id)
    ).first()

    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor profile not found for this account.",
        )
    return profile


def _to_doctor_appointment_item(apt: Appointment) -> DoctorAppointmentItemOut:
    return DoctorAppointmentItemOut(
        id=apt.id,
        appointment_code=apt.appointment_code,
        patient_id=apt.patient_id,
        patient_name=apt.patient.full_name,
        patient_email=apt.patient.email,
        patient_phone=apt.patient.phone,
        starts_at=apt.starts_at,
        ends_at=apt.ends_at,
        consultation_type=apt.consultation_type,
        meeting_link=apt.meeting_link,
        patient_brief=apt.patient_brief,
        status=apt.status,
        payment_status=apt.payment_status,
        fee_amount=apt.fee_amount,
        has_record=bool(apt.medical_records),
    )


@doctor_router.get("/dashboard", response_model=DoctorDashboardResponse)
def get_doctor_dashboard(
    doctor: DoctorProfile = Depends(get_current_doctor_profile),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    today_start = datetime(now.year, now.month, now.day, tzinfo=timezone.utc)
    today_end = today_start + timedelta(days=1)
    month_start = datetime(now.year, now.month, 1, tzinfo=timezone.utc)

    todays_appts = db.scalars(
        select(Appointment)
        .options(
            joinedload(Appointment.patient),
            joinedload(Appointment.medical_records),
        )
        .where(
            Appointment.doctor_id == doctor.id,
            Appointment.starts_at >= today_start,
            Appointment.starts_at < today_end,
            Appointment.status != AppointmentStatus.CANCELLED,
        )
        .order_by(Appointment.starts_at.asc())
    ).unique().all()

    pending_requests = (
        db.scalar(
            select(func.count(Appointment.id)).where(
                Appointment.doctor_id == doctor.id,
                Appointment.status == AppointmentStatus.PENDING,
            )
        )
        or 0
    )

    completed_visits = (
        db.scalar(
            select(func.count(Appointment.id)).where(
                Appointment.doctor_id == doctor.id,
                Appointment.status == AppointmentStatus.COMPLETED,
            )
        )
        or 0
    )

    monthly_earnings = (
        db.scalar(
            select(func.coalesce(func.sum(Appointment.fee_amount), 0)).where(
                Appointment.doctor_id == doctor.id,
                Appointment.starts_at >= month_start,
                Appointment.status.in_(
                    [AppointmentStatus.CONFIRMED, AppointmentStatus.COMPLETED]
                ),
            )
        )
        or Decimal("0.00")
    )

    return DoctorDashboardResponse(
        doctor_id=doctor.id,
        doctor_name=doctor.user.full_name,
        specialty_name=doctor.specialty.name,
        clinic_name=doctor.clinic.name,
        kpis=DoctorDashboardKpisOut(
            todays_appointments=len(todays_appts),
            pending_requests=pending_requests,
            completed_visits=completed_visits,
            monthly_earnings=Decimal(str(monthly_earnings)),
        ),
        todays_queue=[_to_doctor_appointment_item(a) for a in todays_appts],
    )


@doctor_router.get("/appointments", response_model=DoctorAppointmentsListResponse)
def list_doctor_appointments(
    status_filter: AppointmentStatus | None = Query(default=None, alias="status"),
    doctor: DoctorProfile = Depends(get_current_doctor_profile),
    db: Session = Depends(get_db),
):
    stmt = (
        select(Appointment)
        .options(
            joinedload(Appointment.patient),
            joinedload(Appointment.medical_records),
        )
        .where(Appointment.doctor_id == doctor.id)
        .order_by(Appointment.starts_at.desc())
    )
    if status_filter is not None:
        stmt = stmt.where(Appointment.status == status_filter)

    all_for_doctor = db.scalars(
        select(Appointment).where(
            Appointment.doctor_id == doctor.id,
            Appointment.status != AppointmentStatus.CANCELLED,
        )
    ).all()

    video_count = sum(
        1
        for a in all_for_doctor
        if a.consultation_type == AppointmentConsultationType.VIDEO
    )
    in_clinic_count = sum(
        1
        for a in all_for_doctor
        if a.consultation_type == AppointmentConsultationType.IN_CLINIC
    )

    items = db.scalars(stmt).unique().all()
    return DoctorAppointmentsListResponse(
        appointments=[_to_doctor_appointment_item(a) for a in items],
        video_count=video_count,
        in_clinic_count=in_clinic_count,
    )


@doctor_router.patch(
    "/appointments/{appointment_id}/status",
    response_model=DoctorAppointmentItemOut,
)
def update_appointment_status(
    appointment_id: int,
    payload: DoctorStatusUpdateRequest,
    doctor: DoctorProfile = Depends(get_current_doctor_profile),
    db: Session = Depends(get_db),
):
    apt = db.scalars(
        select(Appointment)
        .options(
            joinedload(Appointment.patient),
            joinedload(Appointment.medical_records),
        )
        .where(
            Appointment.id == appointment_id,
            Appointment.doctor_id == doctor.id,
        )
    ).first()

    if not apt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found.",
        )

    apt.status = payload.status
    db.commit()
    db.refresh(apt)
    return _to_doctor_appointment_item(apt)


@doctor_router.get("/schedule", response_model=DoctorScheduleResponse)
def get_doctor_schedule(
    doctor: DoctorProfile = Depends(get_current_doctor_profile),
    db: Session = Depends(get_db),
):
    schedules = db.scalars(
        select(DoctorSchedule)
        .where(DoctorSchedule.doctor_id == doctor.id)
        .order_by(DoctorSchedule.day_of_week.asc(), DoctorSchedule.start_time.asc())
    ).all()

    return DoctorScheduleResponse(
        doctor_id=doctor.id,
        consultation_type=doctor.consultation_type,
        schedules=[
            DoctorScheduleSlotOut(
                id=s.id,
                day_of_week=s.day_of_week,
                start_time=s.start_time,
                end_time=s.end_time,
                slot_duration_mins=s.slot_duration_mins,
                is_available=s.is_available,
            )
            for s in schedules
        ],
    )


@doctor_router.put("/schedule", response_model=DoctorScheduleResponse)
def update_doctor_schedule(
    payload: DoctorScheduleUpdateRequest,
    doctor: DoctorProfile = Depends(get_current_doctor_profile),
    db: Session = Depends(get_db),
):
    for item in payload.schedules:
        if item.end_time <= item.start_time:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Schedule end_time must be after start_time.",
            )

    doctor.consultation_type = payload.consultation_type

    existing = db.scalars(
        select(DoctorSchedule).where(DoctorSchedule.doctor_id == doctor.id)
    ).all()
    for row in existing:
        db.delete(row)
    db.flush()

    for item in payload.schedules:
        db.add(
            DoctorSchedule(
                doctor_id=doctor.id,
                day_of_week=item.day_of_week,
                start_time=item.start_time,
                end_time=item.end_time,
                slot_duration_mins=item.slot_duration_mins,
                is_available=item.is_available,
            )
        )

    db.commit()
    return get_doctor_schedule(doctor=doctor, db=db)


@doctor_router.get(
    "/appointments/{appointment_id}/record",
    response_model=DoctorAppointmentRecordContextOut,
)
def get_appointment_record_context(
    appointment_id: int,
    doctor: DoctorProfile = Depends(get_current_doctor_profile),
    db: Session = Depends(get_db),
):
    apt = db.scalars(
        select(Appointment)
        .options(
            joinedload(Appointment.patient),
            joinedload(Appointment.medical_records),
        )
        .where(
            Appointment.id == appointment_id,
            Appointment.doctor_id == doctor.id,
        )
    ).first()

    if not apt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found.",
        )

    existing_rec = apt.medical_records[0] if apt.medical_records else None
    previous = db.scalars(
        select(Appointment)
        .options(
            joinedload(Appointment.patient),
            joinedload(Appointment.medical_records),
        )
        .where(
            Appointment.patient_id == apt.patient_id,
            Appointment.doctor_id == doctor.id,
            Appointment.id != apt.id,
        )
        .order_by(Appointment.starts_at.desc())
        .limit(5)
    ).unique().all()

    return DoctorAppointmentRecordContextOut(
        appointment=_to_doctor_appointment_item(apt),
        patient_gender=apt.patient.gender.value if apt.patient.gender else None,
        patient_dob=(
            apt.patient.date_of_birth.isoformat()
            if apt.patient.date_of_birth
            else None
        ),
        existing_record=(
            DoctorMedicalRecordOut(
                id=existing_rec.id,
                appointment_id=existing_rec.appointment_id,
                diagnosis=existing_rec.diagnosis,
                prescription_notes=existing_rec.prescription_notes,
                report_pdf_url=existing_rec.report_pdf_url,
                created_at=existing_rec.created_at,
            )
            if existing_rec
            else None
        ),
        previous_visits=[_to_doctor_appointment_item(p) for p in previous],
    )


@doctor_router.post(
    "/appointments/{appointment_id}/record",
    response_model=DoctorMedicalRecordOut,
)
def save_appointment_record(
    appointment_id: int,
    payload: DoctorMedicalRecordUpsertRequest,
    doctor: DoctorProfile = Depends(get_current_doctor_profile),
    db: Session = Depends(get_db),
):
    apt = db.scalars(
        select(Appointment)
        .options(joinedload(Appointment.medical_records))
        .where(
            Appointment.id == appointment_id,
            Appointment.doctor_id == doctor.id,
        )
    ).first()

    if not apt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found.",
        )

    rec = apt.medical_records[0] if apt.medical_records else None
    if rec:
        rec.diagnosis = payload.diagnosis.strip()
        rec.prescription_notes = payload.prescription_notes.strip()
        rec.report_pdf_url = payload.report_pdf_url
    else:
        rec = MedicalRecord(
            appointment_id=apt.id,
            patient_id=apt.patient_id,
            doctor_id=doctor.id,
            diagnosis=payload.diagnosis.strip(),
            prescription_notes=payload.prescription_notes.strip(),
            report_pdf_url=payload.report_pdf_url,
        )
        db.add(rec)

    if apt.status in (AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED):
        apt.status = AppointmentStatus.COMPLETED

    db.commit()
    db.refresh(rec)
    return DoctorMedicalRecordOut(
        id=rec.id,
        appointment_id=rec.appointment_id,
        diagnosis=rec.diagnosis,
        prescription_notes=rec.prescription_notes,
        report_pdf_url=rec.report_pdf_url,
        created_at=rec.created_at,
    )


@doctor_router.get("/profile-earnings", response_model=DoctorProfileEarningsResponse)
def get_doctor_profile_earnings(
    doctor: DoctorProfile = Depends(get_current_doctor_profile),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    year_start = datetime(now.year, 1, 1, tzinfo=timezone.utc)

    total_ytd = (
        db.scalar(
            select(func.coalesce(func.sum(Appointment.fee_amount), 0)).where(
                Appointment.doctor_id == doctor.id,
                Appointment.starts_at >= year_start,
                Appointment.status == AppointmentStatus.COMPLETED,
                Appointment.payment_status == PaymentStatus.PAID,
            )
        )
        or Decimal("0.00")
    )

    pending_payout = (
        db.scalar(
            select(func.coalesce(func.sum(Appointment.fee_amount), 0)).where(
                Appointment.doctor_id == doctor.id,
                Appointment.status.in_(
                    [AppointmentStatus.CONFIRMED, AppointmentStatus.COMPLETED]
                ),
                Appointment.payment_status == PaymentStatus.UNPAID,
            )
        )
        or Decimal("0.00")
    )

    payouts = db.scalars(
        select(Payment)
        .join(Appointment, Appointment.id == Payment.appointment_id)
        .options(joinedload(Payment.appointment), joinedload(Payment.patient))
        .where(
            Appointment.doctor_id == doctor.id,
            Payment.status == PaymentTxnStatus.SUCCESS,
        )
        .order_by(Payment.paid_at.desc())
        .limit(10)
    ).all()

    return DoctorProfileEarningsResponse(
        doctor_id=doctor.id,
        full_name=doctor.user.full_name,
        email=doctor.user.email,
        phone=doctor.user.phone,
        specialty_name=doctor.specialty.name,
        clinic_name=doctor.clinic.name,
        clinic_address=f"{doctor.clinic.address}, {doctor.clinic.city}",
        qualifications=doctor.qualifications,
        experience_years=doctor.experience_years,
        consultation_fee=doctor.consultation_fee,
        consultation_type=doctor.consultation_type,
        bio=doctor.bio,
        is_verified=doctor.is_verified,
        rating_avg=doctor.rating_avg,
        total_reviews=doctor.total_reviews,
        total_earnings_ytd=Decimal(str(total_ytd)),
        pending_payout=Decimal(str(pending_payout)),
        recent_payouts=[
            DoctorPayoutItemOut(
                id=p.id,
                appointment_code=p.appointment.appointment_code,
                patient_name=p.patient.full_name,
                amount=p.amount,
                payment_method=p.payment_method,
                status=p.status,
                paid_at=p.paid_at,
            )
            for p in payouts
        ],
    )


@doctor_router.put("/profile", response_model=DoctorProfileEarningsResponse)
def update_doctor_profile(
    payload: DoctorProfileUpdateRequest,
    doctor: DoctorProfile = Depends(get_current_doctor_profile),
    db: Session = Depends(get_db),
):
    doctor.qualifications = payload.qualifications.strip()
    doctor.experience_years = payload.experience_years
    doctor.consultation_fee = payload.consultation_fee
    doctor.consultation_type = payload.consultation_type
    doctor.bio = payload.bio.strip() if payload.bio else None
    if payload.phone is not None:
        doctor.user.phone = payload.phone.strip() or None

    db.commit()
    return get_doctor_profile_earnings(doctor=doctor, db=db)
