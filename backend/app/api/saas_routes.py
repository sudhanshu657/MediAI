from datetime import date, datetime, timedelta, timezone
import secrets

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.api.auth_routes import get_current_user
from app.db.database import get_db
from app.db.saas_models import (
    Appointment,
    AppointmentConsultationType,
    AppointmentStatus,
    Clinic,
    DoctorConsultationType,
    DoctorProfile,
    DoctorSchedule,
    MedicalRecord,
    PaymentStatus,
    Review,
    Specialty,
    User,
    UserRole,
)
from app.schemas.saas import (
    AppointmentCreateRequest,
    AppointmentOut,
    ClinicSummaryOut,
    DashboardKpisOut,
    DashboardResponse,
    DoctorDetailOut,
    DoctorListItemOut,
    DoctorSlotsResponse,
    MedicalRecordOut,
    PatientProfileOut,
    PatientProfileUpdateRequest,
    ReviewCreateRequest,
    ReviewOut,
    SlotItemOut,
    SpecialtyOut,
    TestimonialOut,
)

saas_router = APIRouter(prefix="/api/v1/saas", tags=["SaaS Appointments"])


def get_current_patient(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != UserRole.PATIENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This action is only available to Patient accounts.",
        )
    return current_user


def _to_clinic_summary(clinic: Clinic) -> ClinicSummaryOut:
    return ClinicSummaryOut(
        id=clinic.id,
        name=clinic.name,
        address=clinic.address,
        city=clinic.city,
        phone=clinic.phone,
    )


def _to_doctor_list_item(doc: DoctorProfile) -> DoctorListItemOut:
    return DoctorListItemOut(
        id=doc.id,
        user_id=doc.user_id,
        full_name=doc.user.full_name,
        specialty_id=doc.specialty_id,
        specialty_name=doc.specialty.name,
        qualifications=doc.qualifications,
        experience_years=doc.experience_years,
        consultation_fee=doc.consultation_fee,
        consultation_type=doc.consultation_type,
        is_verified=doc.is_verified,
        rating_avg=doc.rating_avg,
        total_reviews=doc.total_reviews,
        profile_pic_url=doc.user.profile_pic_url,
        clinic=_to_clinic_summary(doc.clinic),
    )


def _to_appointment_out(apt: Appointment) -> AppointmentOut:
    return AppointmentOut(
        id=apt.id,
        appointment_code=apt.appointment_code,
        patient_id=apt.patient_id,
        doctor_id=apt.doctor_id,
        doctor_name=apt.doctor.user.full_name,
        specialty_name=apt.doctor.specialty.name,
        doctor_image_url=apt.doctor.user.profile_pic_url,
        clinic_name=apt.clinic.name,
        clinic_city=apt.clinic.city,
        starts_at=apt.starts_at,
        ends_at=apt.ends_at,
        consultation_type=apt.consultation_type,
        meeting_link=apt.meeting_link,
        patient_brief=apt.patient_brief,
        status=apt.status,
        payment_status=apt.payment_status,
        fee_amount=apt.fee_amount,
        created_at=apt.created_at,
    )


@saas_router.get("/specialties", response_model=list[SpecialtyOut])
def list_specialties(db: Session = Depends(get_db)):
    rows = db.execute(
        select(Specialty, func.count(DoctorProfile.id).label("doctor_count"))
        .outerjoin(DoctorProfile, DoctorProfile.specialty_id == Specialty.id)
        .where(Specialty.is_active.is_(True))
        .group_by(Specialty.id)
        .order_by(Specialty.id)
    ).all()

    return [
        SpecialtyOut(
            id=sp.id,
            name=sp.name,
            description=sp.description,
            icon_url=sp.icon_url,
            doctor_count=count,
        )
        for sp, count in rows
    ]


@saas_router.get("/doctors", response_model=list[DoctorListItemOut])
def list_doctors(
    q: str | None = Query(default=None),
    specialty_id: int | None = Query(default=None),
    consultation_type: DoctorConsultationType | None = Query(default=None),
    min_rating: float | None = Query(default=None, ge=0, le=5),
    min_experience: int | None = Query(default=None, ge=0),
    sort: str = Query(default="rating", pattern="^(rating|fee_asc|experience)$"),
    db: Session = Depends(get_db),
):
    stmt = (
        select(DoctorProfile)
        .join(User, User.id == DoctorProfile.user_id)
        .join(Specialty, Specialty.id == DoctorProfile.specialty_id)
        .join(Clinic, Clinic.id == DoctorProfile.clinic_id)
        .options(
            joinedload(DoctorProfile.user),
            joinedload(DoctorProfile.specialty),
            joinedload(DoctorProfile.clinic),
        )
        .where(User.is_active.is_(True))
    )

    if specialty_id is not None:
        stmt = stmt.where(DoctorProfile.specialty_id == specialty_id)

    if consultation_type is not None and consultation_type != DoctorConsultationType.BOTH:
        stmt = stmt.where(
            DoctorProfile.consultation_type.in_(
                [consultation_type, DoctorConsultationType.BOTH]
            )
        )

    if min_rating is not None:
        stmt = stmt.where(DoctorProfile.rating_avg >= min_rating)

    if min_experience is not None:
        stmt = stmt.where(DoctorProfile.experience_years >= min_experience)

    if q and q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                User.full_name.ilike(like),
                Specialty.name.ilike(like),
                DoctorProfile.qualifications.ilike(like),
                Clinic.city.ilike(like),
                Clinic.name.ilike(like),
            )
        )

    if sort == "fee_asc":
        stmt = stmt.order_by(DoctorProfile.consultation_fee.asc(), DoctorProfile.id)
    elif sort == "experience":
        stmt = stmt.order_by(DoctorProfile.experience_years.desc(), DoctorProfile.id)
    else:
        stmt = stmt.order_by(
            DoctorProfile.rating_avg.desc(),
            DoctorProfile.total_reviews.desc(),
            DoctorProfile.id,
        )

    doctors = db.scalars(stmt).all()
    return [_to_doctor_list_item(d) for d in doctors]


@saas_router.get("/doctors/{doctor_id}", response_model=DoctorDetailOut)
def get_doctor_detail(doctor_id: int, db: Session = Depends(get_db)):
    doc = db.scalars(
        select(DoctorProfile)
        .options(
            joinedload(DoctorProfile.user),
            joinedload(DoctorProfile.specialty),
            joinedload(DoctorProfile.clinic),
            joinedload(DoctorProfile.reviews).joinedload(Review.patient),
        )
        .where(DoctorProfile.id == doctor_id)
    ).first()

    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not found.",
        )

    base = _to_doctor_list_item(doc)
    reviews = sorted(doc.reviews, key=lambda r: r.created_at, reverse=True)
    return DoctorDetailOut(
        **base.model_dump(),
        bio=doc.bio,
        reviews=[
            ReviewOut(
                id=r.id,
                appointment_id=r.appointment_id,
                patient_name=r.patient.full_name,
                doctor_id=r.doctor_id,
                rating=r.rating,
                comment=r.comment,
                is_featured=r.is_featured,
                created_at=r.created_at,
            )
            for r in reviews
        ],
    )


@saas_router.get("/doctors/{doctor_id}/slots", response_model=DoctorSlotsResponse)
def get_doctor_slots(
    doctor_id: int,
    target_date: date = Query(..., alias="date"),
    db: Session = Depends(get_db),
):
    doc = db.get(DoctorProfile, doctor_id)
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not found.",
        )

    # Convert Python weekday (Mon=0..Sun=6) to schema convention (Sun=0..Sat=6)
    schema_dow = (target_date.weekday() + 1) % 7

    schedules = db.scalars(
        select(DoctorSchedule)
        .where(
            DoctorSchedule.doctor_id == doctor_id,
            DoctorSchedule.day_of_week == schema_dow,
            DoctorSchedule.is_available.is_(True),
        )
        .order_by(DoctorSchedule.start_time.asc())
    ).all()

    if not schedules:
        return DoctorSlotsResponse(
            doctor_id=doctor_id,
            date=target_date,
            slot_duration_mins=30,
        )

    day_start = datetime.combine(target_date, datetime.min.time(), tzinfo=timezone.utc)
    day_end = day_start + timedelta(days=1)

    active_appointments = db.scalars(
        select(Appointment).where(
            Appointment.doctor_id == doctor_id,
            Appointment.status.in_(
                [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED]
            ),
            Appointment.starts_at < day_end,
            Appointment.ends_at > day_start,
        )
    ).all()

    morning: list[SlotItemOut] = []
    afternoon: list[SlotItemOut] = []
    evening: list[SlotItemOut] = []

    slot_duration = schedules[0].slot_duration_mins

    for sched in schedules:
        cursor = datetime.combine(target_date, sched.start_time, tzinfo=timezone.utc)
        window_end = datetime.combine(target_date, sched.end_time, tzinfo=timezone.utc)
        delta = timedelta(minutes=sched.slot_duration_mins)

        while cursor + delta <= window_end:
            slot_end = cursor + delta
            overlaps = any(
                apt.starts_at < slot_end and apt.ends_at > cursor
                for apt in active_appointments
            )
            item = SlotItemOut(
                label=cursor.strftime("%I:%M %p"),
                starts_at=cursor,
                ends_at=slot_end,
                available=not overlaps,
            )
            if cursor.hour < 12:
                morning.append(item)
            elif cursor.hour < 17:
                afternoon.append(item)
            else:
                evening.append(item)
            cursor = slot_end

    return DoctorSlotsResponse(
        doctor_id=doctor_id,
        date=target_date,
        slot_duration_mins=slot_duration,
        morning=morning,
        afternoon=afternoon,
        evening=evening,
    )


@saas_router.post(
    "/appointments",
    response_model=AppointmentOut,
    status_code=status.HTTP_201_CREATED,
)
def create_appointment(
    payload: AppointmentCreateRequest,
    current_user: User = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    if payload.ends_at <= payload.starts_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Appointment end time must be after start time.",
        )

    patient = current_user
    doc = db.scalars(
        select(DoctorProfile)
        .options(
            joinedload(DoctorProfile.user),
            joinedload(DoctorProfile.specialty),
            joinedload(DoctorProfile.clinic),
        )
        .where(DoctorProfile.id == payload.doctor_id)
    ).first()
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not found.",
        )

    if (
        doc.consultation_type != DoctorConsultationType.BOTH
        and doc.consultation_type.value != payload.consultation_type.value
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"This doctor only supports {doc.consultation_type.value} consultations.",
        )

    code = f"MC-{payload.starts_at.year}-{secrets.randbelow(9000) + 1000}"
    meeting_link = (
        f"https://meet.medico.health/{code.lower()}"
        if payload.consultation_type == AppointmentConsultationType.VIDEO
        else None
    )

    apt = Appointment(
        appointment_code=code,
        patient_id=patient.id,
        doctor_id=doc.id,
        clinic_id=doc.clinic_id,
        starts_at=payload.starts_at,
        ends_at=payload.ends_at,
        consultation_type=payload.consultation_type,
        meeting_link=meeting_link,
        patient_brief=payload.patient_brief,
        status=AppointmentStatus.CONFIRMED,
        payment_status=PaymentStatus.UNPAID,
        fee_amount=doc.consultation_fee,
    )

    db.add(apt)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        err_text = str(exc.orig).lower() if exc.orig else str(exc).lower()
        if "excl_doctor_no_double_booking" in err_text or "exclusion" in err_text:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This time slot is already booked for the selected doctor. Please choose another slot.",
            ) from exc
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Could not create appointment due to a conflicting record.",
        ) from exc

    db.refresh(apt)
    apt_loaded = db.scalars(
        select(Appointment)
        .options(
            joinedload(Appointment.doctor).joinedload(DoctorProfile.user),
            joinedload(Appointment.doctor).joinedload(DoctorProfile.specialty),
            joinedload(Appointment.clinic),
        )
        .where(Appointment.id == apt.id)
    ).one()
    return _to_appointment_out(apt_loaded)


@saas_router.get("/appointments", response_model=list[AppointmentOut])
def list_appointments(
    status_filter: AppointmentStatus | None = Query(default=None, alias="status"),
    current_user: User = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    patient = current_user
    stmt = (
        select(Appointment)
        .options(
            joinedload(Appointment.doctor).joinedload(DoctorProfile.user),
            joinedload(Appointment.doctor).joinedload(DoctorProfile.specialty),
            joinedload(Appointment.clinic),
        )
        .where(Appointment.patient_id == patient.id)
        .order_by(Appointment.starts_at.desc())
    )
    if status_filter is not None:
        stmt = stmt.where(Appointment.status == status_filter)

    return [_to_appointment_out(a) for a in db.scalars(stmt).all()]


@saas_router.patch(
    "/appointments/{appointment_id}/cancel",
    response_model=AppointmentOut,
)
def cancel_appointment(
    appointment_id: int,
    current_user: User = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    apt = db.scalars(
        select(Appointment)
        .options(
            joinedload(Appointment.doctor).joinedload(DoctorProfile.user),
            joinedload(Appointment.doctor).joinedload(DoctorProfile.specialty),
            joinedload(Appointment.clinic),
        )
        .where(Appointment.id == appointment_id)
    ).first()

    if not apt or apt.patient_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found.",
        )

    if apt.status == AppointmentStatus.COMPLETED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Completed appointments cannot be cancelled.",
        )

    apt.status = AppointmentStatus.CANCELLED
    db.commit()
    db.refresh(apt)
    return _to_appointment_out(apt)


@saas_router.get("/dashboard", response_model=DashboardResponse)
def get_patient_dashboard(
    current_user: User = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    patient = current_user

    upcoming = db.scalars(
        select(Appointment)
        .options(
            joinedload(Appointment.doctor).joinedload(DoctorProfile.user),
            joinedload(Appointment.doctor).joinedload(DoctorProfile.specialty),
            joinedload(Appointment.clinic),
        )
        .where(
            Appointment.patient_id == patient.id,
            Appointment.status.in_(
                [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED]
            ),
        )
        .order_by(Appointment.starts_at.asc())
    ).all()

    total_consultations = (
        db.scalar(
            select(func.count(Appointment.id)).where(
                Appointment.patient_id == patient.id,
                Appointment.status == AppointmentStatus.COMPLETED,
            )
        )
        or 0
    )

    records = db.scalars(
        select(MedicalRecord)
        .options(joinedload(MedicalRecord.doctor).joinedload(DoctorProfile.user))
        .where(MedicalRecord.patient_id == patient.id)
        .order_by(MedicalRecord.created_at.desc())
        .limit(10)
    ).all()

    total_reports = (
        db.scalar(
            select(func.count(MedicalRecord.id)).where(
                MedicalRecord.patient_id == patient.id
            )
        )
        or 0
    )

    return DashboardResponse(
        patient_id=patient.id,
        patient_name=patient.full_name,
        kpis=DashboardKpisOut(
            upcoming_visits=len(upcoming),
            total_consultations=total_consultations,
            total_reports=total_reports,
            next_appointment_at=upcoming[0].starts_at if upcoming else None,
        ),
        upcoming_appointments=[_to_appointment_out(a) for a in upcoming],
        recent_records=[
            MedicalRecordOut(
                id=r.id,
                appointment_id=r.appointment_id,
                doctor_name=r.doctor.user.full_name,
                diagnosis=r.diagnosis,
                prescription_notes=r.prescription_notes,
                report_pdf_url=r.report_pdf_url,
                created_at=r.created_at,
            )
            for r in records
        ],
    )


@saas_router.post(
    "/reviews",
    response_model=ReviewOut,
    status_code=status.HTTP_201_CREATED,
)
def create_review(
    payload: ReviewCreateRequest,
    current_user: User = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    apt = db.scalars(
        select(Appointment)
        .options(joinedload(Appointment.patient))
        .where(Appointment.id == payload.appointment_id)
    ).first()
    if not apt or apt.patient_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found.",
        )

    if apt.status != AppointmentStatus.COMPLETED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reviews can only be submitted for completed appointments.",
        )

    review = Review(
        appointment_id=apt.id,
        patient_id=apt.patient_id,
        doctor_id=apt.doctor_id,
        rating=payload.rating,
        comment=payload.comment,
        is_featured=payload.is_featured,
    )
    db.add(review)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A review has already been submitted for this appointment.",
        ) from exc

    db.refresh(review)
    return ReviewOut(
        id=review.id,
        appointment_id=review.appointment_id,
        patient_name=apt.patient.full_name,
        doctor_id=review.doctor_id,
        rating=review.rating,
        comment=review.comment,
        is_featured=review.is_featured,
        created_at=review.created_at,
    )


@saas_router.get("/testimonials", response_model=list[TestimonialOut])
def list_featured_testimonials(
    limit: int = Query(default=3, ge=1, le=20),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(Review)
        .options(
            joinedload(Review.patient),
            joinedload(Review.doctor).joinedload(DoctorProfile.user),
            joinedload(Review.doctor).joinedload(DoctorProfile.specialty),
        )
        .where(Review.is_featured.is_(True))
        .order_by(Review.created_at.desc())
        .limit(limit)
    ).all()

    return [
        TestimonialOut(
            id=r.id,
            patient_name=r.patient.full_name,
            doctor_name=r.doctor.user.full_name,
            specialty_name=r.doctor.specialty.name,
            rating=r.rating,
            comment=r.comment,
            created_at=r.created_at,
        )
        for r in rows
    ]


@saas_router.get("/profile", response_model=PatientProfileOut)
def get_patient_profile(
    current_user: User = Depends(get_current_patient),
):
    patient = current_user
    return PatientProfileOut(
        id=patient.id,
        full_name=patient.full_name,
        email=patient.email,
        phone=patient.phone,
        date_of_birth=patient.date_of_birth,
        gender=patient.gender,
    )


@saas_router.put("/profile", response_model=PatientProfileOut)
def update_patient_profile(
    payload: PatientProfileUpdateRequest,
    current_user: User = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    patient = current_user
    patient.full_name = payload.full_name.strip()
    patient.phone = payload.phone.strip() if payload.phone else None
    patient.date_of_birth = payload.date_of_birth
    patient.gender = payload.gender

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="That phone number is already associated with another account.",
        ) from exc

    db.refresh(patient)
    return PatientProfileOut(
        id=patient.id,
        full_name=patient.full_name,
        email=patient.email,
        phone=patient.phone,
        date_of_birth=patient.date_of_birth,
        gender=patient.gender,
    )
