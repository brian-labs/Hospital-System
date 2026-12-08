-- ============================================================
-- V16: payments
-- ============================================================

INSERT INTO PaymentMethod (MethodName) VALUES
    ('CASH'),
    ('MPESA'),
    ('CARD'),
    ('BANK_TRANSFER')
ON CONFLICT DO NOTHING;

INSERT INTO Permissions (PermissionCode, PermissionDescription) VALUES
    ('PAYMENT_READ',  'View payments and invoice statements'),
    ('PAYMENT_WRITE', 'Record payments against invoices')
ON CONFLICT DO NOTHING;

INSERT INTO RolesPermission (RolesId, PermissionsId)
SELECT r.RolesId, p.Permissionid
FROM (VALUES
        ('ADMIN',        'PAYMENT_READ'),
        ('ADMIN',        'PAYMENT_WRITE'),
        ('ACCOUNTANT',   'PAYMENT_READ'),
        ('ACCOUNTANT',   'PAYMENT_WRITE'),
        ('RECEPTIONIST', 'PAYMENT_READ'),
        ('RECEPTIONIST', 'PAYMENT_WRITE')
     ) AS g (RoleName, PermissionCode)
JOIN Roles r       ON r.RoleName = g.RoleName
JOIN Permissions p ON p.PermissionCode = g.PermissionCode
ON CONFLICT DO NOTHING;
