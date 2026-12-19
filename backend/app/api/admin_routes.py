from datetime import datetime, time, timedelta, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.api.auth_routes import get_current_user
from app.db.database import get_db
from app.db.saas_models import (
    Appointment,
    AppointmentStatus,
    Clinic,
    DoctorProfile,
    DoctorSchedule,
    Payment,
    PaymentStatus,
    PaymentTxnStatus,
    Specialty,
    User,
    UserRole,
)
from app.schemas.admin import (
    AdminActivityLogOut,
    AdminAnalyticsResponse,
    AdminAppointmentItemOut,
    AdminAppointmentStatusRequest,
    AdminClinicCreateRequest,
    AdminClinicItemOut,
    AdminClinicLoadOut,
    AdminClinicRevenueOut,
    AdminCreateDoctorRequest,
    AdminCreateUserRequest,
    AdminDashboardKpisOut,
    AdminDashboardResponse,
    AdminDoctorAccountOut,
    AdminDoctorResetPasswordRequest,
    AdminDoctorsDirectoryResponse,
    AdminDoctorStatusUpdateRequest,
    AdminGlobalAppointmentsResponse,
    AdminSpecialtyBreakdownOut,
    AdminSpecialtyItemOut,
    AdminTransactionLedgerOut,
    AdminUserItemOut,
    AdminUserStatusRequest,
)
from app.services.auth_service import hash_password

admin_router = APIRouter(prefix="/api/v1/admin", tags=["Admin Portal"])


def get_current_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin account required to access the Admin Portal.",
        )
    return current_user


def _to_doctor_account_out(doc: DoctorProfile) -> AdminDoctorAccountOut:
    return AdminDoctorAccountOut(
        doctor_id=doc.id,
        user_id=doc.user_id,
        full_name=doc.user.full_name,
        email=doc.user.email,
        phone=doc.user.phone,
        profile_pic_url=doc.user.profile_pic_url,
        specialty_id=doc.specialty_id,
        specialty_name=doc.specialty.name,
        clinic_id=doc.clinic_id,
        clinic_name=doc.clinic.name,
        qualifications=doc.qualifications,
        experience_years=doc.experience_years,
        consultation_fee=doc.consultation_fee,
        consultation_type=doc.consultation_type,
        is_active=doc.user.is_active,
        is_verified=doc.is_verified,
        rating_avg=doc.rating_avg,
        total_reviews=doc.total_reviews,
        created_at=doc.user.created_at,
    )


def _to_clinic_out(c: Clinic) -> AdminClinicItemOut:
    return AdminClinicItemOut(
        id=c.id,
        name=c.name,
        address=c.address,
        city=c.city,
        phone=c.phone,
        email=c.email,
        is_active=c.is_active,
    )


def _to_appointment_out(a: Appointment) -> AdminAppointmentItemOut:
    return AdminAppointmentItemOut(
        id=a.id,
        appointment_code=a.appointment_code,
        patient_name=a.patient.full_name,
        patient_email=a.patient.email,
        doctor_name=a.doctor.user.full_name,
        specialty_name=a.doctor.specialty.name,
        clinic_id=a.clinic_id,
        clinic_name=a.clinic.name,
        starts_at=a.starts_at,
        ends_at=a.ends_at,
        consultation_type=a.consultation_type,
        status=a.status,
        payment_status=a.payment_status,
        fee_amount=a.fee_amount,
    )


@admin_router.get("/dashboard", response_model=AdminDashboardResponse)
def get_admin_dashboard(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    today_start = datetime(now.year, now.month, now.day, tzinfo=timezone.utc)
    today_end = today_start + timedelta(days=1)

    total_doctors = db.scalar(select(func.count(DoctorProfile.id))) or 0
    total_patients = (
        db.scalar(
            select(func.count(User.id)).where(User.role == UserRole.PATIENT)
        )
        or 0
    )
    todays_appointments = (
        db.scalar(
            select(func.count(Appointment.id)).where(
                Appointment.starts_at >= today_start,
                Appointment.starts_at < today_end,
                Appointment.status != AppointmentStatus.CANCELLED,
            )
        )
        or 0
    )
    total_revenue = (
        db.scalar(
            select(func.coalesce(func.sum(Appointment.fee_amount), 0)).where(
                Appointment.status != AppointmentStatus.CANCELLED
            )
        )
        or Decimal("0.00")
    )
    pending_verifications = (
        db.scalar(
            select(func.count(DoctorProfile.id)).where(
                DoctorProfile.is_verified.is_(False)
            )
        )
        or 0
    )

    spec_rows = db.execute(
        select(Specialty.name, func.count(Appointment.id).label("cnt"))
        .join(DoctorProfile, DoctorProfile.specialty_id == Specialty.id)
        .join(Appointment, Appointment.doctor_id == DoctorProfile.id)
        .group_by(Specialty.name)
        .order_by(func.count(Appointment.id).desc())
    ).all()

    total_spec_appts = sum(cnt for _, cnt in spec_rows) or 1
    specialty_breakdown = [
        AdminSpecialtyBreakdownOut(
            specialty_name=name,
            appointment_count=cnt,
            percentage=round((cnt / total_spec_appts) * 100),
        )
        for name, cnt in spec_rows
    ]

    recent_appts = db.scalars(
        select(Appointment)
        .options(
            joinedload(Appointment.patient),
            joinedload(Appointment.doctor).joinedload(DoctorProfile.user),
        )
        .order_by(Appointment.created_at.desc())
        .limit(5)
    ).all()

    recent_activity = [
        AdminActivityLogOut(
            id=f"apt-{a.id}",
            title=f"Appointment {a.appointment_code} ({a.status.value})",
            detail=f"{a.patient.full_name} booked with {a.doctor.user.full_name}",
            timestamp=a.created_at,
        )
        for a in recent_appts
    ]

    return AdminDashboardResponse(
        admin_name=admin.full_name,
        kpis=AdminDashboardKpisOut(
            total_doctors=total_doctors,
            total_patients=total_patients,
            todays_appointments=todays_appointments,
            total_revenue=Decimal(str(total_revenue)),
            pending_verifications=pending_verifications,
        ),
        specialty_breakdown=specialty_breakdown,
        recent_activity=recent_activity,
    )


@admin_router.get("/doctors", response_model=AdminDoctorsDirectoryResponse)
def list_admin_doctors(
    q: str | None = Query(default=None),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    stmt = (
        select(DoctorProfile)
        .join(User, User.id == DoctorProfile.user_id)
        .join(Specialty, Specialty.id == DoctorProfile.specialty_id)
        .options(
            joinedload(DoctorProfile.user),
            joinedload(DoctorProfile.specialty),
            joinedload(DoctorProfile.clinic),
        )
        .order_by(DoctorProfile.id.desc())
    )
    if q and q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                User.full_name.ilike(like),
                User.email.ilike(like),
                Specialty.name.ilike(like),
            )
        )

    doctors = db.scalars(stmt).all()
    specialties = db.scalars(
        select(Specialty).where(Specialty.is_active.is_(True)).order_by(Specialty.name)
    ).all()
    clinics = db.scalars(select(Clinic).order_by(Clinic.id)).all()

    return AdminDoctorsDirectoryResponse(
        doctors=[_to_doctor_account_out(d) for d in doctors],
        specialties=[
            AdminSpecialtyItemOut(id=s.id, name=s.name) for s in specialties
        ],
        clinics=[_to_clinic_out(c) for c in clinics],
    )


@admin_router.post(
    "/doctors",
    response_model=AdminDoctorAccountOut,
    status_code=status.HTTP_201_CREATED,
)
def create_doctor_account(
    payload: AdminCreateDoctorRequest,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    specialty = db.get(Specialty, payload.specialty_id)
    if not specialty:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected specialty not found.",
        )

    clinic = db.get(Clinic, payload.clinic_id)
    if not clinic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected clinic not found.",
        )

    normalized_email = payload.email.strip().lower()
    existing = db.scalars(select(User).where(User.email == normalized_email)).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        clinic_id=clinic.id,
        full_name=payload.full_name.strip(),
        email=normalized_email,
        phone=payload.phone.strip() if payload.phone else None,
        password_hash=hash_password(payload.password),
        role=UserRole.DOCTOR,
        profile_pic_url=payload.profile_pic_url,
        is_active=True,
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email or phone number is already registered.",
        ) from exc

    profile = DoctorProfile(
        user_id=user.id,
        specialty_id=specialty.id,
        clinic_id=clinic.id,
        bio=payload.bio.strip() if payload.bio else None,
        qualifications=payload.qualifications.strip(),
        experience_years=payload.experience_years,
        consultation_fee=payload.consultation_fee,
        consultation_type=payload.consultation_type,
        is_verified=True,
    )
    db.add(profile)
    db.flush()

    # Seed default Mon-Fri availability so the new doctor is immediately bookable
    for dow in (1, 2, 3, 4, 5):
        db.add(
            DoctorSchedule(
                doctor_id=profile.id,
                day_of_week=dow,
                start_time=time(9, 0),
                end_time=time(13, 0),
                slot_duration_mins=30,
                is_available=True,
            )
        )
        db.add(
            DoctorSchedule(
                doctor_id=profile.id,
                day_of_week=dow,
                start_time=time(14, 0),
                end_time=time(18, 0),
                slot_duration_mins=30,
                is_available=True,
            )
        )

    db.commit()
    loaded = db.scalars(
        select(DoctorProfile)
        .options(
            joinedload(DoctorProfile.user),
            joinedload(DoctorProfile.specialty),
            joinedload(DoctorProfile.clinic),
        )
        .where(DoctorProfile.id == profile.id)
    ).one()
    return _to_doctor_account_out(loaded)


@admin_router.patch(
    "/doctors/{doctor_id}/status",
    response_model=AdminDoctorAccountOut,
)
def update_doctor_account_status(
    doctor_id: int,
    payload: AdminDoctorStatusUpdateRequest,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    doc = db.scalars(
        select(DoctorProfile)
        .options(
            joinedload(DoctorProfile.user),
            joinedload(DoctorProfile.specialty),
            joinedload(DoctorProfile.clinic),
        )
        .where(DoctorProfile.id == doctor_id)
    ).first()

    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not found.",
        )

    if payload.is_active is not None:
        doc.user.is_active = payload.is_active
    if payload.is_verified is not None:
        doc.is_verified = payload.is_verified

    db.commit()
    db.refresh(doc)
    return _to_doctor_account_out(doc)


@admin_router.post("/doctors/{doctor_id}/reset-password")
def reset_doctor_password(
    doctor_id: int,
    payload: AdminDoctorResetPasswordRequest,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    doc = db.scalars(
        select(DoctorProfile)
        .options(joinedload(DoctorProfile.user))
        .where(DoctorProfile.id == doctor_id)
    ).first()

    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not found.",
        )

    doc.user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": f"Password updated for {doc.user.full_name}."}


@admin_router.get("/appointments", response_model=AdminGlobalAppointmentsResponse)
def list_global_appointments(
    q: str | None = Query(default=None),
    status_filter: AppointmentStatus | None = Query(default=None, alias="status"),
    clinic_id: int | None = Query(default=None),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    stmt = (
        select(Appointment)
        .options(
            joinedload(Appointment.patient),
            joinedload(Appointment.doctor).joinedload(DoctorProfile.user),
            joinedload(Appointment.doctor).joinedload(DoctorProfile.specialty),
            joinedload(Appointment.clinic),
        )
        .order_by(Appointment.starts_at.desc())
    )

    if status_filter is not None:
        stmt = stmt.where(Appointment.status == status_filter)
    if clinic_id is not None:
        stmt = stmt.where(Appointment.clinic_id == clinic_id)

    appts = db.scalars(stmt).all()
    if q and q.strip():
        needle = q.strip().lower()
        appts = [
            a
            for a in appts
            if needle in a.appointment_code.lower()
            or needle in a.patient.full_name.lower()
            or needle in a.doctor.user.full_name.lower()
        ]

    now = datetime.now(timezone.utc)
    today_start = datetime(now.year, now.month, now.day, tzinfo=timezone.utc)
    today_end = today_start + timedelta(days=1)

    clinics = db.scalars(select(Clinic).order_by(Clinic.id)).all()
    load_rows = db.execute(
        select(Appointment.clinic_id, func.count(Appointment.id))
        .where(
            Appointment.starts_at >= today_start,
            Appointment.starts_at < today_end,
            Appointment.status != AppointmentStatus.CANCELLED,
        )
        .group_by(Appointment.clinic_id)
    ).all()
    load_map = {cid: cnt for cid, cnt in load_rows}

    return AdminGlobalAppointmentsResponse(
        appointments=[_to_appointment_out(a) for a in appts],
        clinic_loads=[
            AdminClinicLoadOut(
                clinic_id=c.id,
                clinic_name=c.name,
                todays_count=load_map.get(c.id, 0),
            )
            for c in clinics
        ],
        clinics=[_to_clinic_out(c) for c in clinics],
    )


@admin_router.patch(
    "/appointments/{appointment_id}/status",
    response_model=AdminAppointmentItemOut,
)
def admin_update_appointment_status(
    appointment_id: int,
    payload: AdminAppointmentStatusRequest,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    apt = db.scalars(
        select(Appointment)
        .options(
            joinedload(Appointment.patient),
            joinedload(Appointment.doctor).joinedload(DoctorProfile.user),
            joinedload(Appointment.doctor).joinedload(DoctorProfile.specialty),
            joinedload(Appointment.clinic),
        )
        .where(Appointment.id == appointment_id)
    ).first()

    if not apt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found.",
        )

    apt.status = payload.status
    db.commit()
    db.refresh(apt)
    return _to_appointment_out(apt)


@admin_router.get("/analytics", response_model=AdminAnalyticsResponse)
def get_admin_analytics(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    total_revenue = (
        db.scalar(
            select(func.coalesce(func.sum(Appointment.fee_amount), 0)).where(
                Appointment.status != AppointmentStatus.CANCELLED
            )
        )
        or Decimal("0.00")
    )
    paid_revenue = (
        db.scalar(
            select(func.coalesce(func.sum(Appointment.fee_amount), 0)).where(
                Appointment.status != AppointmentStatus.CANCELLED,
                Appointment.payment_status == PaymentStatus.PAID,
            )
        )
        or Decimal("0.00")
    )
    unpaid_revenue = (
        db.scalar(
            select(func.coalesce(func.sum(Appointment.fee_amount), 0)).where(
                Appointment.status != AppointmentStatus.CANCELLED,
                Appointment.payment_status == PaymentStatus.UNPAID,
            )
        )
        or Decimal("0.00")
    )

    clinics = db.scalars(select(Clinic).order_by(Clinic.id)).all()
    active_clinics = sum(1 for c in clinics if c.is_active)

    clinic_breakdown: list[AdminClinicRevenueOut] = []
    for c in clinics:
        doc_count = (
            db.scalar(
                select(func.count(DoctorProfile.id))
                .join(User, User.id == DoctorProfile.user_id)
                .where(
                    DoctorProfile.clinic_id == c.id,
                    User.is_active.is_(True),
                )
            )
            or 0
        )
        consult_count = (
            db.scalar(
                select(func.count(Appointment.id)).where(
                    Appointment.clinic_id == c.id,
                    Appointment.status != AppointmentStatus.CANCELLED,
                )
            )
            or 0
        )
        rev = (
            db.scalar(
                select(func.coalesce(func.sum(Appointment.fee_amount), 0)).where(
                    Appointment.clinic_id == c.id,
                    Appointment.status != AppointmentStatus.CANCELLED,
                )
            )
            or Decimal("0.00")
        )
        clinic_breakdown.append(
            AdminClinicRevenueOut(
                clinic_id=c.id,
                clinic_name=c.name,
                city=c.city,
                active_doctors=doc_count,
                total_consultations=consult_count,
                revenue_generated=Decimal(str(rev)),
                is_active=c.is_active,
            )
        )

    txns = db.scalars(
        select(Payment)
        .options(
            joinedload(Payment.appointment)
            .joinedload(Appointment.doctor)
            .joinedload(DoctorProfile.user),
            joinedload(Payment.patient),
        )
        .order_by(Payment.paid_at.desc())
        .limit(20)
    ).all()

    return AdminAnalyticsResponse(
        total_revenue=Decimal(str(total_revenue)),
        paid_revenue=Decimal(str(paid_revenue)),
        unpaid_revenue=Decimal(str(unpaid_revenue)),
        active_clinics=active_clinics,
        clinic_breakdown=clinic_breakdown,
        transactions=[
            AdminTransactionLedgerOut(
                id=t.id,
                appointment_code=t.appointment.appointment_code,
                patient_name=t.patient.full_name,
                doctor_name=t.appointment.doctor.user.full_name,
                amount=t.amount,
                payment_method=t.payment_method,
                status=t.status,
                paid_at=t.paid_at,
            )
            for t in txns
        ],
    )


@admin_router.post(
    "/clinics",
    response_model=AdminClinicItemOut,
    status_code=status.HTTP_201_CREATED,
)
def create_clinic(
    payload: AdminClinicCreateRequest,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    clinic = Clinic(
        name=payload.name.strip(),
        address=payload.address.strip(),
        city=payload.city.strip(),
        phone=payload.phone.strip() if payload.phone else None,
        email=payload.email.strip() if payload.email else None,
        is_active=True,
    )
    db.add(clinic)
    db.commit()
    db.refresh(clinic)
    return _to_clinic_out(clinic)


@admin_router.get("/admins", response_model=list[AdminUserItemOut])
def list_admin_users(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(User)
        .where(User.role == UserRole.ADMIN)
        .order_by(User.id.asc())
    ).all()
    return [
        AdminUserItemOut(
            id=u.id,
            full_name=u.full_name,
            email=u.email,
            phone=u.phone,
            is_active=u.is_active,
            created_at=u.created_at,
        )
        for u in rows
    ]


@admin_router.post(
    "/admins",
    response_model=AdminUserItemOut,
    status_code=status.HTTP_201_CREATED,
)
def create_admin_user(
    payload: AdminCreateUserRequest,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    normalized_email = payload.email.strip().lower()
    existing = db.scalars(select(User).where(User.email == normalized_email)).first()
    if existing:
        if existing.role == UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An Admin account with this email already exists.",
            )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"This email belongs to a {existing.role.value} account. Use a dedicated admin email.",
        )

    new_admin = User(
        clinic_id=admin.clinic_id,
        full_name=payload.full_name.strip(),
        email=normalized_email,
        phone=payload.phone.strip() if payload.phone else None,
        password_hash=hash_password(payload.password),
        role=UserRole.ADMIN,
        is_active=True,
    )
    db.add(new_admin)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email or phone number is already registered.",
        ) from exc

    db.refresh(new_admin)
    return AdminUserItemOut(
        id=new_admin.id,
        full_name=new_admin.full_name,
        email=new_admin.email,
        phone=new_admin.phone,
        is_active=new_admin.is_active,
        created_at=new_admin.created_at,
    )


@admin_router.patch("/admins/{user_id}/status", response_model=AdminUserItemOut)
def update_admin_user_status(
    user_id: int,
    payload: AdminUserStatusRequest,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    if user_id == admin.id and not payload.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot deactivate your own currently signed-in Admin account.",
        )

    target = db.scalars(
        select(User).where(User.id == user_id, User.role == UserRole.ADMIN)
    ).first()
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Admin account not found.",
        )

    target.is_active = payload.is_active
    db.commit()
    db.refresh(target)
    return AdminUserItemOut(
        id=target.id,
        full_name=target.full_name,
        email=target.email,
        phone=target.phone,
        is_active=target.is_active,
        created_at=target.created_at,
    )
