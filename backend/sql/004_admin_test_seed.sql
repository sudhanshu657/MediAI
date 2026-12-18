-- =============================================================================
-- Medico — Admin Portal Login Seed
-- Migration: 004_admin_test_seed.sql
--
-- Test Admin Login:
--   Email:    admin@medico.health
--   Password: Admin@123
--
-- Safe to run multiple times (idempotent) in Neon SQL Editor.
-- =============================================================================

BEGIN;

INSERT INTO users (
    clinic_id,
    full_name,
    email,
    phone,
    password_hash,
    role,
    gender,
    is_active
) VALUES (
    (SELECT id FROM clinics ORDER BY id LIMIT 1),
    'Medico Super Admin',
    'admin@medico.health',
    '+1-555-0100',
    'pbkdf2_sha256$120000$322b22152028212548160d2f49a26c6a$f7acc20bfd782b333bb30c4bdcd28eb3255b484d27ba7ad0d007468e0453d2a4',
    'ADMIN',
    'OTHER',
    TRUE
)
ON CONFLICT (email) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    role = 'ADMIN',
    password_hash = EXCLUDED.password_hash,
    is_active = TRUE;

COMMIT;
