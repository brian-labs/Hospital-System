-- ============================================================
-- V13: appointments
-- ============================================================

ALTER TABLE Appointment ADD COLUMN Active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE UNIQUE INDEX uq_appt_doctor_slot
    ON Appointment (Doctorid, AppointmentDate, AppointmentTime) WHERE Active;

CREATE UNIQUE INDEX uq_appt_patient_slot
    ON Appointment (Patientid, AppointmentDate, AppointmentTime) WHERE Active;

INSERT INTO Permissions (PermissionCode, PermissionDescription) VALUES
    ('APPOINTMENT_READ',  'View appointments'),
    ('APPOINTMENT_WRITE', 'Book appointments and change their status')
ON CONFLICT DO NOTHING;

INSERT INTO RolesPermission (RolesId, PermissionsId)
SELECT r.RolesId, p.Permissionid
FROM (VALUES
        ('ADMIN',        'APPOINTMENT_READ'),
        ('ADMIN',        'APPOINTMENT_WRITE'),
        ('RECEPTIONIST', 'APPOINTMENT_READ'),
        ('RECEPTIONIST', 'APPOINTMENT_WRITE'),
        ('NURSE',        'APPOINTMENT_READ'),
        ('NURSE',        'APPOINTMENT_WRITE'),
        ('DOCTOR',       'APPOINTMENT_READ'),
        ('DOCTOR',       'APPOINTMENT_WRITE')
     ) AS g (RoleName, PermissionCode)
JOIN Roles r       ON r.RoleName = g.RoleName
JOIN Permissions p ON p.PermissionCode = g.PermissionCode
ON CONFLICT DO NOTHING;
