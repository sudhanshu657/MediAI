-- =============================================================================
-- Medico — SaaS Doctor Appointment Platform Seed Data
-- Migration: 002_saas_seed.sql
--
-- Safe to run multiple times (idempotent) in Neon SQL Editor after
-- 001_saas_schema.sql has succeeded.
-- =============================================================================

BEGIN;

-- 1. Clinics
INSERT INTO clinics (name, address, city, phone, email, latitude, longitude)
SELECT 'Medico Central Plaza', '245 Westside Medical Ave, Suite 400', 'New York', '+1-800-555-0199', 'central@medico.health', 40.758000, -73.985500
WHERE NOT EXISTS (SELECT 1 FROM clinics WHERE name = 'Medico Central Plaza');

INSERT INTO clinics (name, address, city, phone, email, latitude, longitude)
SELECT 'Midtown Health Center', '118 Lexington Ave, Floor 3', 'New York', '+1-800-555-0240', 'midtown@medico.health', 40.742900, -73.981800
WHERE NOT EXISTS (SELECT 1 FROM clinics WHERE name = 'Midtown Health Center');

-- 2. Specialties (matches frontend Homepage cards)
INSERT INTO specialties (name, description, icon_url) VALUES
    ('General Medicine', 'Comprehensive primary care for all ages and everyday health needs.', 'stethoscope'),
    ('Cardiology', 'Heart & vascular care from board-certified cardiac specialists.', 'heart-pulse'),
    ('Pediatrics', 'Gentle, attentive healthcare tailored for infants, kids, and teens.', 'baby'),
    ('Orthopedics', 'Expert bone, joint, spine, and sports injury treatment.', 'bone'),
    ('Dermatology', 'Advanced skin, hair, and nail care for healthier confidence.', 'sparkles'),
    ('Neurology', 'Specialized diagnosis and care for brain and nerve conditions.', 'brain')
ON CONFLICT (name) DO NOTHING;

-- 3. Users (1 demo admin, 1 demo patient, 6 verified doctors)
-- NOTE: Replace placeholder hashes with real bcrypt/argon2 hashes once auth is wired.
INSERT INTO users (clinic_id, full_name, email, phone, password_hash, role, profile_pic_url, gender)
VALUES
    (
        (SELECT id FROM clinics WHERE name = 'Medico Central Plaza'),
        'Medico Admin',
        'admin@medico.health',
        '+1-555-0100',
        'PLACEHOLDER_HASH_REPLACE_IN_AUTH',
        'ADMIN',
        NULL,
        'OTHER'
    ),
    (
        (SELECT id FROM clinics WHERE name = 'Medico Central Plaza'),
        'Alex Carter',
        'alex.carter@example.com',
        '+1-555-0101',
        'PLACEHOLDER_HASH_REPLACE_IN_AUTH',
        'PATIENT',
        NULL,
        'MALE'
    ),
    (
        (SELECT id FROM clinics WHERE name = 'Medico Central Plaza'),
        'Dr. Sarah Jenkins',
        'sarah.jenkins@medico.health',
        '+1-555-0201',
        'PLACEHOLDER_HASH_REPLACE_IN_AUTH',
        'DOCTOR',
        '/doctors/dermatologist.png',
        'FEMALE'
    ),
    (
        (SELECT id FROM clinics WHERE name = 'Midtown Health Center'),
        'Dr. Marcus Vance',
        'marcus.vance@medico.health',
        '+1-555-0202',
        'PLACEHOLDER_HASH_REPLACE_IN_AUTH',
        'DOCTOR',
        '/doctors/gp.png',
        'MALE'
    ),
    (
        (SELECT id FROM clinics WHERE name = 'Medico Central Plaza'),
        'Dr. Elena Rostova',
        'elena.rostova@medico.health',
        '+1-555-0203',
        'PLACEHOLDER_HASH_REPLACE_IN_AUTH',
        'DOCTOR',
        '/doctors/pediatrician.png',
        'FEMALE'
    ),
    (
        (SELECT id FROM clinics WHERE name = 'Midtown Health Center'),
        'Dr. David Chen',
        'david.chen@medico.health',
        '+1-555-0204',
        'PLACEHOLDER_HASH_REPLACE_IN_AUTH',
        'DOCTOR',
        '/doctors/gp.png',
        'MALE'
    ),
    (
        (SELECT id FROM clinics WHERE name = 'Medico Central Plaza'),
        'Dr. Ananya Patel',
        'ananya.patel@medico.health',
        '+1-555-0205',
        'PLACEHOLDER_HASH_REPLACE_IN_AUTH',
        'DOCTOR',
        '/doctors/dermatologist.png',
        'FEMALE'
    ),
    (
        (SELECT id FROM clinics WHERE name = 'Midtown Health Center'),
        'Dr. Ryan Brooks',
        'ryan.brooks@medico.health',
        '+1-555-0206',
        'PLACEHOLDER_HASH_REPLACE_IN_AUTH',
        'DOCTOR',
        '/doctors/gp.png',
        'MALE'
    )
ON CONFLICT (email) DO NOTHING;

-- 4. Doctor Profiles (1:1 with doctor users)
INSERT INTO doctor_profiles (
    user_id, specialty_id, clinic_id, bio, qualifications,
    experience_years, consultation_fee, consultation_type, is_verified
) VALUES
    (
        (SELECT id FROM users WHERE email = 'sarah.jenkins@medico.health'),
        (SELECT id FROM specialties WHERE name = 'Cardiology'),
        (SELECT id FROM clinics WHERE name = 'Medico Central Plaza'),
        'Dr. Sarah Jenkins is a board-certified cardiologist specializing in preventive cardiology, hypertension, and non-invasive heart diagnostics with over 14 years of clinical experience.',
        'MD, FACC — Interventional Cardiologist',
        14, 75.00, 'BOTH', TRUE
    ),
    (
        (SELECT id FROM users WHERE email = 'marcus.vance@medico.health'),
        (SELECT id FROM specialties WHERE name = 'General Medicine'),
        (SELECT id FROM clinics WHERE name = 'Midtown Health Center'),
        'Dr. Marcus Vance provides patient-centered primary care focusing on chronic disease management, preventive wellness, and rapid diagnostics for adults.',
        'MBBS, MD — Internal Medicine',
        11, 55.00, 'BOTH', TRUE
    ),
    (
        (SELECT id FROM users WHERE email = 'elena.rostova@medico.health'),
        (SELECT id FROM specialties WHERE name = 'Pediatrics'),
        (SELECT id FROM clinics WHERE name = 'Medico Central Plaza'),
        'Dr. Elena Rostova is passionate about supporting families through every stage of childhood development, from newborn care and vaccinations to adolescent wellness.',
        'MD, FAAP — Pediatric Specialist',
        10, 60.00, 'BOTH', TRUE
    ),
    (
        (SELECT id FROM users WHERE email = 'david.chen@medico.health'),
        (SELECT id FROM specialties WHERE name = 'Dermatology'),
        (SELECT id FROM clinics WHERE name = 'Midtown Health Center'),
        'Dr. David Chen specializes in medical and clinical dermatology, helping patients manage eczema, acne, allergies, and long-term skin health.',
        'MD, FAAD — Clinical Dermatologist',
        9, 65.00, 'BOTH', TRUE
    ),
    (
        (SELECT id FROM users WHERE email = 'ananya.patel@medico.health'),
        (SELECT id FROM specialties WHERE name = 'Neurology'),
        (SELECT id FROM clinics WHERE name = 'Medico Central Plaza'),
        'Dr. Ananya Patel treats migraines, neuropathy, sleep disorders, and memory concerns using the latest diagnostic imaging and individualized care plans.',
        'MD, DM — Consultant Neurologist',
        13, 85.00, 'BOTH', TRUE
    ),
    (
        (SELECT id FROM users WHERE email = 'ryan.brooks@medico.health'),
        (SELECT id FROM specialties WHERE name = 'Orthopedics'),
        (SELECT id FROM clinics WHERE name = 'Midtown Health Center'),
        'Dr. Ryan Brooks focuses on minimally invasive joint care, sports injury recovery, and back pain rehabilitation for active patients of all ages.',
        'MS Ortho — Sports & Joint Specialist',
        12, 80.00, 'IN_CLINIC', TRUE
    )
ON CONFLICT (user_id) DO NOTHING;

-- 5. Weekly Doctor Schedules (Mon-Fri: 09:00-13:00 & 14:00-18:00, 30-min slots)
INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, slot_duration_mins, is_available)
SELECT dp.id, d.dow, s.start_t, s.end_t, 30, TRUE
FROM doctor_profiles dp
CROSS JOIN (VALUES (1), (2), (3), (4), (5)) AS d(dow)
CROSS JOIN (VALUES ('09:00'::TIME, '13:00'::TIME), ('14:00'::TIME, '18:00'::TIME)) AS s(start_t, end_t)
WHERE NOT EXISTS (
    SELECT 1 FROM doctor_schedules ds
    WHERE ds.doctor_id = dp.id
      AND ds.day_of_week = d.dow
      AND ds.start_time = s.start_t
);

-- 6. Sample Appointments (1 completed + 2 upcoming)
INSERT INTO appointments (
    appointment_code, patient_id, doctor_id, clinic_id,
    starts_at, ends_at, consultation_type, meeting_link,
    patient_brief, status, payment_status, fee_amount
) VALUES
    (
        'MC-2026-1001',
        (SELECT id FROM users WHERE email = 'alex.carter@example.com'),
        (SELECT dp.id FROM doctor_profiles dp JOIN users u ON u.id = dp.user_id WHERE u.email = 'sarah.jenkins@medico.health'),
        (SELECT id FROM clinics WHERE name = 'Medico Central Plaza'),
        '2026-12-01 10:00:00+00', '2026-12-01 10:30:00+00',
        'VIDEO', 'https://meet.medico.health/mc-2026-1001',
        'Annual preventive cardiac checkup and lipid profile review.',
        'COMPLETED', 'PAID', 75.00
    ),
    (
        'MC-2026-1002',
        (SELECT id FROM users WHERE email = 'alex.carter@example.com'),
        (SELECT dp.id FROM doctor_profiles dp JOIN users u ON u.id = dp.user_id WHERE u.email = 'marcus.vance@medico.health'),
        (SELECT id FROM clinics WHERE name = 'Midtown Health Center'),
        '2026-12-05 14:30:00+00', '2026-12-05 15:00:00+00',
        'IN_CLINIC', NULL,
        'Routine CBC blood panel review and Vitamin D follow-up.',
        'COMPLETED', 'PAID', 55.00
    ),
    (
        'MC-2026-1003',
        (SELECT id FROM users WHERE email = 'alex.carter@example.com'),
        (SELECT dp.id FROM doctor_profiles dp JOIN users u ON u.id = dp.user_id WHERE u.email = 'sarah.jenkins@medico.health'),
        (SELECT id FROM clinics WHERE name = 'Medico Central Plaza'),
        '2026-12-20 14:30:00+00', '2026-12-20 15:00:00+00',
        'VIDEO', 'https://meet.medico.health/mc-2026-1003',
        'Follow-up on cholesterol lifestyle plan.',
        'CONFIRMED', 'PAID', 75.00
    )
ON CONFLICT (appointment_code) DO NOTHING;

-- 7. Sample Payments
INSERT INTO payments (appointment_id, patient_id, transaction_id, amount, payment_method, status)
VALUES
    (
        (SELECT id FROM appointments WHERE appointment_code = 'MC-2026-1001'),
        (SELECT id FROM users WHERE email = 'alex.carter@example.com'),
        'TXN-MED-2026-1001', 75.00, 'CARD', 'SUCCESS'
    ),
    (
        (SELECT id FROM appointments WHERE appointment_code = 'MC-2026-1002'),
        (SELECT id FROM users WHERE email = 'alex.carter@example.com'),
        'TXN-MED-2026-1002', 55.00, 'UPI', 'SUCCESS'
    ),
    (
        (SELECT id FROM appointments WHERE appointment_code = 'MC-2026-1003'),
        (SELECT id FROM users WHERE email = 'alex.carter@example.com'),
        'TXN-MED-2026-1003', 75.00, 'CARD', 'SUCCESS'
    )
ON CONFLICT (transaction_id) DO NOTHING;

-- 8. Sample Medical Records
INSERT INTO medical_records (appointment_id, patient_id, doctor_id, diagnosis, prescription_notes, report_pdf_url)
SELECT
    a.id, a.patient_id, a.doctor_id,
    'Borderline LDL cholesterol — lifestyle modification advised',
    'Omega-3 Fish Oil 1000mg daily with dinner. Repeat Lipid Profile in 3 months.',
    '/analyzer'
FROM appointments a
WHERE a.appointment_code = 'MC-2026-1001'
  AND NOT EXISTS (SELECT 1 FROM medical_records mr WHERE mr.appointment_id = a.id);

INSERT INTO medical_records (appointment_id, patient_id, doctor_id, diagnosis, prescription_notes, report_pdf_url)
SELECT
    a.id, a.patient_id, a.doctor_id,
    'Mild Vitamin D insufficiency',
    'Vitamin D3 2000 IU once daily after breakfast for 8 weeks.',
    '/analyzer'
FROM appointments a
WHERE a.appointment_code = 'MC-2026-1002'
  AND NOT EXISTS (SELECT 1 FROM medical_records mr WHERE mr.appointment_id = a.id);

-- 9. Sample Verified Reviews (fires trg_reviews_recalculate_rating automatically!)
INSERT INTO reviews (appointment_id, patient_id, doctor_id, rating, comment, is_featured)
SELECT
    a.id, a.patient_id, a.doctor_id, 5,
    'Dr. Jenkins reviewed my lab report ahead of the call and explained everything clearly. Booking took less than two minutes!',
    TRUE
FROM appointments a
WHERE a.appointment_code = 'MC-2026-1001'
ON CONFLICT (appointment_id) DO NOTHING;

INSERT INTO reviews (appointment_id, patient_id, doctor_id, rating, comment, is_featured)
SELECT
    a.id, a.patient_id, a.doctor_id, 5,
    'Very thorough consultation and zero waiting time. Having my prescriptions right in the dashboard saves so much effort.',
    TRUE
FROM appointments a
WHERE a.appointment_code = 'MC-2026-1002'
ON CONFLICT (appointment_id) DO NOTHING;

COMMIT;
