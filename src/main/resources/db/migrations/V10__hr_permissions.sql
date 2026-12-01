-- ============================================================
-- V10: permissions for the hr module (departments and staff)
-- ============================================================

INSERT INTO Permissions (PermissionCode, PermissionDescription) VALUES
    ('DEPARTMENT_READ',   'View departments'),
    ('DEPARTMENT_WRITE',  'Create and change departments'),
    ('STAFF_READ',        'View staff (without salary)'),
    ('STAFF_WRITE',       'Create and change staff'),
    ('STAFF_SALARY_READ', 'See staff salaries')
ON CONFLICT DO NOTHING;

INSERT INTO RolesPermission (RolesId, PermissionsId)
SELECT r.RolesId, p.Permissionid
FROM Roles r
CROSS JOIN Permissions p
WHERE r.RoleName = 'ADMIN'
  AND p.PermissionCode IN
      ('DEPARTMENT_READ', 'DEPARTMENT_WRITE', 'STAFF_READ', 'STAFF_WRITE', 'STAFF_SALARY_READ')
ON CONFLICT DO NOTHING;
