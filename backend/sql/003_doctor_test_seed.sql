-- =============================================================================
-- Medico — Doctor Portal Test Account & Sample Queue Seed
-- Migration: 003_doctor_test_seed.sql
--
-- Test Doctor Login:
--   Email:    oberoisudhanshu215@gmail.com
--   Password: Doctor@123
--
-- Safe to run multiple times (idempotent) in Neon SQL Editor.
-- =============================================================================

BEGIN;

-- 1. Create / update Doctor User for Sudhanshu Kumar Singh
INSERT INTO users (
    clinic_id,
    full_name,
    email,
    phone,
    password_hash,
    role,
    profile_pic_url,
    gender,
    is_active
) VALUES (
    (SELECT id FROM clinics WHERE name = 'Medico Central Plaza' LIMIT 1),
    'Dr. Sudhanshu Kumar Singh',
    'oberoisudhanshu215@gmail.com',
    '+91-9876543210',
    'pbkdf2_sha256$120000$d98e3ab9cc6caf174290934c3b511fbe$55f2d6e304e0b981c0f36a3ad78e377553de1b7811799fa9c7cf938b86e7d5da',
    'DOCTOR',
    '/doctors/gp.png',
    'MALE',
    TRUE
)
ON CONFLICT (email) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    role = 'DOCTOR',
    password_hash = EXCLUDED.password_hash,
    is_active = TRUE;

-- 2. Create Doctor Profile (1:1 with user)
INSERT INTO doctor_profiles (
    user_id,
    specialty_id,
    clinic_id,
    bio,
    qualifications,
    experience_years,
    consultation_fee,
    consultation_type,
    is_verified
) VALUES (
    (SELECT id FROM users WHERE email = 'oberoisudhanshu215@gmail.com'),
    (SELECT id FROM specialties WHERE name = 'Cardiology' LIMIT 1),
    (SELECT id FROM clinics WHERE name = 'Medico Central Plaza' LIMIT 1),
    'Dr. Sudhanshu Kumar Singh is a board-certified consultant physician and cardiologist dedicated to preventive care, chronic condition management, and clear patient communication.',
    'MBBS, MD — Cardiology & Internal Medicine',
    10,
    75.00,
    'BOTH',
    TRUE
)
ON CONFLICT (user_id) DO NOTHING;

-- 3. Seed Mon-Fri Weekly Schedule (09:00-13:00 & 14:00-18:00, 30-min slots)
INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, slot_duration_mins, is_available)
SELECT dp.id, d.dow, s.start_t, s.end_t, 30, TRUE
FROM doctor_profiles dp
JOIN users u ON u.id = dp.user_id
CROSS JOIN (VALUES (1), (2), (3), (4), (5)) AS d(dow)
CROSS JOIN (VALUES ('09:00'::TIME, '13:00'::TIME), ('14:00'::TIME, '18:00'::TIME)) AS s(start_t, end_t)
WHERE u.email = 'oberoisudhanshu215@gmail.com'
  AND NOT EXISTS (
      SELECT 1 FROM doctor_schedules ds
      WHERE ds.doctor_id = dp.id
        AND ds.day_of_week = d.dow
        AND ds.start_time = s.start_t
  );

COMMIT;
