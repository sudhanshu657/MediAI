-- =============================================================================
-- MediCons / Medico — SaaS Doctor Appointment Platform Schema (PostgreSQL / Neon)
-- Migration: 001_saas_schema.sql
--
-- Safe to run once (and idempotent on re-run) in Neon SQL Editor using the
-- direct (non-pooler) connection.
--
-- Does NOT modify existing AI Doctor tables:
--   doctors, consultations, messages, reports
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 0. Required Extension (for GiST exclusion constraint with INT + TSTZRANGE)
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- -----------------------------------------------------------------------------
-- 1. Native PostgreSQL ENUM Types (idempotent creation)
-- -----------------------------------------------------------------------------
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('PATIENT', 'DOCTOR', 'ADMIN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE gender_type AS ENUM ('MALE', 'FEMALE', 'OTHER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE doctor_consultation_type AS ENUM ('IN_CLINIC', 'VIDEO', 'BOTH');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE appointment_consultation_type AS ENUM ('IN_CLINIC', 'VIDEO');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE appointment_status AS ENUM (
        'PENDING',
        'CONFIRMED',
        'COMPLETED',
        'CANCELLED',
        'NO_SHOW'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE payment_status AS ENUM ('UNPAID', 'PAID', 'REFUNDED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE payment_method AS ENUM ('CARD', 'UPI', 'NETBANKING', 'CASH');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE payment_txn_status AS ENUM ('SUCCESS', 'FAILED', 'REFUNDED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- -----------------------------------------------------------------------------
-- 2. Shared Helper Functions
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------------------------------
-- 3. Tables (ordered by foreign-key dependencies)
-- -----------------------------------------------------------------------------

-- 3.1 clinics — SaaS / Multi-Branch Organizations
CREATE TABLE IF NOT EXISTS clinics (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        VARCHAR(150) NOT NULL,
    address     TEXT NOT NULL,
    city        VARCHAR(100) NOT NULL,
    phone       VARCHAR(25),
    email       VARCHAR(150),
    latitude    NUMERIC(9, 6),
    longitude   NUMERIC(9, 6),
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.2 users — Unified Auth & Profiles (Patients, Doctors, Admins)
CREATE TABLE IF NOT EXISTS users (
    id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    clinic_id        INTEGER REFERENCES clinics(id) ON DELETE SET NULL,
    full_name        VARCHAR(150) NOT NULL,
    email            VARCHAR(150) NOT NULL UNIQUE,
    phone            VARCHAR(25) UNIQUE,
    password_hash    TEXT NOT NULL,
    role             user_role NOT NULL DEFAULT 'PATIENT',
    profile_pic_url  TEXT,
    date_of_birth    DATE,
    gender           gender_type,
    is_active        BOOLEAN NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.3 specialties — Medical Departments
CREATE TABLE IF NOT EXISTS specialties (
    id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name         VARCHAR(100) NOT NULL UNIQUE,
    description  TEXT,
    icon_url     TEXT,
    is_active    BOOLEAN NOT NULL DEFAULT TRUE
);

-- 3.4 doctor_profiles — Doctor Professional Details (1:1 with users)
CREATE TABLE IF NOT EXISTS doctor_profiles (
    id                 INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id            INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    specialty_id       INTEGER NOT NULL REFERENCES specialties(id) ON DELETE RESTRICT,
    clinic_id          INTEGER NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
    bio                TEXT,
    qualifications     VARCHAR(255) NOT NULL,
    experience_years   INTEGER NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
    consultation_fee   NUMERIC(10, 2) NOT NULL CHECK (consultation_fee >= 0),
    consultation_type  doctor_consultation_type NOT NULL DEFAULT 'BOTH',
    is_verified        BOOLEAN NOT NULL DEFAULT FALSE,
    rating_avg         NUMERIC(2, 1) NOT NULL DEFAULT 0.0 CHECK (rating_avg >= 0.0 AND rating_avg <= 5.0),
    total_reviews      INTEGER NOT NULL DEFAULT 0 CHECK (total_reviews >= 0)
);

-- 3.5 doctor_schedules — Weekly Availability Windows
CREATE TABLE IF NOT EXISTS doctor_schedules (
    id                  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    doctor_id           INTEGER NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
    day_of_week         SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0 = Sunday
    start_time          TIME NOT NULL,
    end_time            TIME NOT NULL,
    slot_duration_mins  INTEGER NOT NULL DEFAULT 30 CHECK (slot_duration_mins BETWEEN 10 AND 120),
    is_available        BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_schedule_time_order CHECK (end_time > start_time)
);

-- 3.6 appointments — Core Booking Engine (with Zero Double-Booking constraint)
CREATE TABLE IF NOT EXISTS appointments (
    id                 INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    appointment_code   VARCHAR(32) NOT NULL UNIQUE,
    patient_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    doctor_id          INTEGER NOT NULL REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    clinic_id          INTEGER NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
    starts_at          TIMESTAMPTZ NOT NULL,
    ends_at            TIMESTAMPTZ NOT NULL,
    consultation_type  appointment_consultation_type NOT NULL,
    meeting_link       TEXT,
    patient_brief      TEXT,
    status             appointment_status NOT NULL DEFAULT 'PENDING',
    payment_status     payment_status NOT NULL DEFAULT 'UNPAID',
    fee_amount         NUMERIC(10, 2) NOT NULL CHECK (fee_amount >= 0),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_appointment_time_order CHECK (ends_at > starts_at),
    CONSTRAINT excl_doctor_no_double_booking EXCLUDE USING gist (
        doctor_id WITH =,
        tstzrange(starts_at, ends_at, '[)') WITH &&
    ) WHERE (status IN ('PENDING', 'CONFIRMED'))
);

-- 3.7 payments — Billing & Transactions
CREATE TABLE IF NOT EXISTS payments (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    appointment_id  INTEGER NOT NULL REFERENCES appointments(id) ON DELETE RESTRICT,
    patient_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    transaction_id  VARCHAR(100) NOT NULL UNIQUE,
    amount          NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
    payment_method  payment_method NOT NULL,
    status          payment_txn_status NOT NULL DEFAULT 'SUCCESS',
    paid_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.8 medical_records — Prescriptions & Reports
CREATE TABLE IF NOT EXISTS medical_records (
    id                  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    appointment_id      INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    patient_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    doctor_id           INTEGER NOT NULL REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
    diagnosis           TEXT,
    prescription_notes  TEXT,
    report_pdf_url      TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.9 reviews — Patient Ratings & Homepage Testimonials (1:1 per appointment)
CREATE TABLE IF NOT EXISTS reviews (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    appointment_id  INTEGER NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
    patient_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    doctor_id       INTEGER NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
    rating          SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment         TEXT,
    is_featured     BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 4. Performance & Search Indexes
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_doctor_profiles_search
    ON doctor_profiles (specialty_id, consultation_type, rating_avg DESC);

CREATE INDEX IF NOT EXISTS idx_appointments_patient_schedule
    ON appointments (patient_id, starts_at, status);

CREATE INDEX IF NOT EXISTS idx_appointments_doctor_schedule
    ON appointments (doctor_id, starts_at, status);

CREATE INDEX IF NOT EXISTS idx_doctor_schedules_doctor_day
    ON doctor_schedules (doctor_id, day_of_week)
    WHERE is_available = TRUE;

CREATE INDEX IF NOT EXISTS idx_payments_appointment
    ON payments (appointment_id);

CREATE INDEX IF NOT EXISTS idx_medical_records_patient
    ON medical_records (patient_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reviews_doctor_featured
    ON reviews (doctor_id, is_featured, created_at DESC);

-- -----------------------------------------------------------------------------
-- 5. Triggers (updated_at + auto-recalculate doctor ratings)
-- -----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_appointments_updated_at ON appointments;
CREATE TRIGGER trg_appointments_updated_at
    BEFORE UPDATE ON appointments
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE FUNCTION recalculate_doctor_rating()
RETURNS TRIGGER AS $$
DECLARE
    target_doctor_id INTEGER;
BEGIN
    target_doctor_id := COALESCE(NEW.doctor_id, OLD.doctor_id);

    UPDATE doctor_profiles
    SET
        rating_avg = COALESCE((
            SELECT ROUND(AVG(rating)::NUMERIC, 1)
            FROM reviews
            WHERE doctor_id = target_doctor_id
        ), 0.0),
        total_reviews = (
            SELECT COUNT(*)
            FROM reviews
            WHERE doctor_id = target_doctor_id
        )
    WHERE id = target_doctor_id;

    -- Handle case where a review's doctor_id itself was reassigned
    IF TG_OP = 'UPDATE' AND OLD.doctor_id IS DISTINCT FROM NEW.doctor_id THEN
        UPDATE doctor_profiles
        SET
            rating_avg = COALESCE((
                SELECT ROUND(AVG(rating)::NUMERIC, 1)
                FROM reviews
                WHERE doctor_id = OLD.doctor_id
            ), 0.0),
            total_reviews = (
                SELECT COUNT(*)
                FROM reviews
                WHERE doctor_id = OLD.doctor_id
            )
        WHERE id = OLD.doctor_id;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_reviews_recalculate_rating ON reviews;
CREATE TRIGGER trg_reviews_recalculate_rating
    AFTER INSERT OR UPDATE OR DELETE ON reviews
    FOR EACH ROW EXECUTE FUNCTION recalculate_doctor_rating();

COMMIT;
