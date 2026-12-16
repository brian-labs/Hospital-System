-- ============================================================
-- V19: Staff_appointment_rescheduling
-- ============================================================

ALTER TABLE Appointment
    ADD COLUMN RescheduledToAppointmentId INT NULL;

ALTER TABLE Appointment
    ADD CONSTRAINT uq_appointment_rescheduled_to
        UNIQUE (RescheduledToAppointmentId);

ALTER TABLE Appointment
    ADD CONSTRAINT fk_appointment_rescheduled_to
        FOREIGN KEY (RescheduledToAppointmentId)
        REFERENCES Appointment(Appointmentid)
        ON DELETE RESTRICT;

-- Dedicated permission for staff-assisted rescheduling.
INSERT INTO Permissions (PermissionCode, PermissionDescription)
VALUES (
    'APPOINTMENT_RESCHEDULE',
    'Reschedule appointments on behalf of patients'
)
ON CONFLICT DO NOTHING;

-- Only administrators and receptionists receive this permission.
INSERT INTO RolesPermission (RolesId, PermissionsId)
SELECT r.RolesId, p.Permissionid
FROM (VALUES
    ('ADMIN', 'APPOINTMENT_RESCHEDULE'),
    ('RECEPTIONIST', 'APPOINTMENT_RESCHEDULE')
) AS g (RoleName, PermissionCode)
JOIN Roles r ON r.RoleName = g.RoleName
JOIN Permissions p ON p.PermissionCode = g.PermissionCode
ON CONFLICT DO NOTHING;
