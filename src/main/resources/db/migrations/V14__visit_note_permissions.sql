-- ============================================================
-- V14: visit notes
-- ============================================================

INSERT INTO Permissions (PermissionCode, PermissionDescription) VALUES
    ('VISITNOTE_READ',  'View visit notes'),
    ('VISITNOTE_WRITE', 'Record visit notes for own appointments')
ON CONFLICT DO NOTHING;

INSERT INTO RolesPermission (RolesId, PermissionsId)
SELECT r.RolesId, p.Permissionid
FROM (VALUES
        ('ADMIN',  'VISITNOTE_READ'),
        ('DOCTOR', 'VISITNOTE_READ'),
        ('DOCTOR', 'VISITNOTE_WRITE'),
        ('NURSE',  'VISITNOTE_READ')
     ) AS g (RoleName, PermissionCode)
JOIN Roles r       ON r.RoleName = g.RoleName
JOIN Permissions p ON p.PermissionCode = g.PermissionCode
ON CONFLICT DO NOTHING;
