-- ============================================================
-- V12: outpatient 
-- ============================================================

INSERT INTO Permissions (PermissionCode, PermissionDescription) VALUES
    ('DOCTOR_READ',    'View doctors'),
    ('DOCTOR_WRITE',   'Register and edit doctors'),
    ('SCHEDULE_READ',  'View doctor schedules'),
    ('SCHEDULE_WRITE', 'Create and change doctor schedules')
ON CONFLICT DO NOTHING;

INSERT INTO RolesPermission (RolesId, PermissionsId)
SELECT r.RolesId, p.Permissionid
FROM (VALUES
        ('ADMIN',        'DOCTOR_READ'),
        ('ADMIN',        'DOCTOR_WRITE'),
        ('ADMIN',        'SCHEDULE_READ'),
        ('ADMIN',        'SCHEDULE_WRITE'),
        ('RECEPTIONIST', 'DOCTOR_READ'),
        ('RECEPTIONIST', 'SCHEDULE_READ'),
        ('NURSE',        'DOCTOR_READ'),
        ('NURSE',        'SCHEDULE_READ'),
        ('DOCTOR',       'DOCTOR_READ'),
        ('DOCTOR',       'SCHEDULE_READ')
     ) AS g (RoleName, PermissionCode)
JOIN Roles r       ON r.RoleName = g.RoleName
JOIN Permissions p ON p.PermissionCode = g.PermissionCode
ON CONFLICT DO NOTHING;

INSERT INTO AppointmentStatus (StatusName) VALUES
    ('BOOKED'),
    ('CHECKED_IN'),
    ('COMPLETED'),
    ('CANCELLED'),
    ('NO_SHOW')
ON CONFLICT DO NOTHING;
