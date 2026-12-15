-- ============================================================
-- V18: Appointment_reschedule_required_status
-- ============================================================

INSERT INTO AppointmentStatus (StatusName)
VALUES ('RESCHEDULE_REQUIRED')
ON CONFLICT (StatusName) DO NOTHING;
