-- ============================================================
-- V11: patient module
-- ============================================================

CREATE SEQUENCE IF NOT EXISTS patient_mrn_seq START WITH 1 INCREMENT BY 1;

INSERT INTO Permissions (PermissionCode, PermissionDescription) VALUES
    ('PATIENT_READ',  'View patients'),
    ('PATIENT_WRITE', 'Register and edit patients')
ON CONFLICT DO NOTHING;

INSERT INTO RolesPermission (RolesId, PermissionsId)
SELECT r.RolesId, p.Permissionid
FROM (VALUES
        ('ADMIN',        'PATIENT_READ'),
        ('ADMIN',        'PATIENT_WRITE'),
        ('RECEPTIONIST', 'PATIENT_READ'),
        ('RECEPTIONIST', 'PATIENT_WRITE'),
        ('DOCTOR',       'PATIENT_READ'),
        ('NURSE',        'PATIENT_READ'),
        ('NURSE',        'PATIENT_WRITE')
     ) AS g (RoleName, PermissionCode)
JOIN Roles r       ON r.RoleName = g.RoleName
JOIN Permissions p ON p.PermissionCode = g.PermissionCode
ON CONFLICT DO NOTHING;
