-- =============================================================================
-- Medico — Reset SaaS Sample Data for Clean End-to-End Testing
--
-- Clears all seeded clinics, doctors, patients, schedules, appointments,
-- payments, medical records, and reviews.
--
-- PRESERVES:
--   1. Admin login (`admin@medico.health` / `Admin@123`) so you can log in
--      to /admin and create clinics & doctors from scratch.
--   2. `specialties` lookup table (required for Doctor onboarding dropdown).
--   3. Existing AI Doctor tables (`doctors`, `consultations`, `messages`, `reports`).
-- =============================================================================

BEGIN;

DELETE FROM reviews;
DELETE FROM medical_records;
DELETE FROM payments;
DELETE FROM appointments;
DELETE FROM doctor_schedules;
DELETE FROM doctor_profiles;
DELETE FROM users WHERE email <> 'admin@medico.health';
UPDATE users SET clinic_id = NULL WHERE email = 'admin@medico.health';
DELETE FROM clinics;

COMMIT;
