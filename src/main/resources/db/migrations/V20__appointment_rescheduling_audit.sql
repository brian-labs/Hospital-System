-- ============================================================
-- V20 : Appointment_rescheduling_audit
-- ============================================================


ALTER TABLE Appointment
    ADD COLUMN RescheduledByStaffId INT NULL,
    ADD COLUMN RescheduledAt TIMESTAMPTZ NULL;

ALTER TABLE Appointment
    ADD CONSTRAINT fk_appointment_rescheduled_by_staff
        FOREIGN KEY (RescheduledByStaffId)
        REFERENCES Staff(StaffId)
        ON DELETE RESTRICT;

ALTER TABLE Appointment
    ADD CONSTRAINT chk_appointment_rescheduling_audit
        CHECK (
            (RescheduledToAppointmentId IS NULL
                AND RescheduledByStaffId IS NULL
                AND RescheduledAt IS NULL)
            OR
            (RescheduledToAppointmentId IS NOT NULL
                AND RescheduledByStaffId IS NOT NULL
                AND RescheduledAt IS NOT NULL)
        );
