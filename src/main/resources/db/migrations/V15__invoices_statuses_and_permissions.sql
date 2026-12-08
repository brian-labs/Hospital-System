-- ============================================================
-- V15: invoices
-- ============================================================

INSERT INTO InvoiceStatus (StatusName) VALUES
    ('UNPAID'),
    ('PARTIALLY_PAID'),
    ('PAID'),
    ('CANCELLED')
ON CONFLICT DO NOTHING;

ALTER TABLE Invoices ADD COLUMN Appointmentid INT NULL;

ALTER TABLE Invoices
    ADD CONSTRAINT fk_invoice_appointment
    FOREIGN KEY (Appointmentid) REFERENCES Appointment(Appointmentid) ON DELETE RESTRICT;

CREATE UNIQUE INDEX uq_invoice_appointment
    ON Invoices (Appointmentid) WHERE Appointmentid IS NOT NULL;

INSERT INTO Permissions (PermissionCode, PermissionDescription) VALUES
    ('SERVICE_READ',   'View the service catalog'),
    ('SERVICE_WRITE',  'Create and price catalog services'),
    ('INVOICE_READ',   'View invoices'),
    ('INVOICE_WRITE',  'Create and cancel invoices')
ON CONFLICT DO NOTHING;

INSERT INTO RolesPermission (RolesId, PermissionsId)
SELECT r.RolesId, p.Permissionid
FROM (VALUES
        ('ADMIN',        'SERVICE_READ'),
        ('ADMIN',        'SERVICE_WRITE'),
        ('ADMIN',        'INVOICE_READ'),
        ('ADMIN',        'INVOICE_WRITE'),
        ('ACCOUNTANT',   'SERVICE_READ'),
        ('ACCOUNTANT',   'SERVICE_WRITE'),
        ('ACCOUNTANT',   'INVOICE_READ'),
        ('ACCOUNTANT',   'INVOICE_WRITE'),
        ('RECEPTIONIST', 'SERVICE_READ'),
        ('RECEPTIONIST', 'INVOICE_READ'),
        ('RECEPTIONIST', 'INVOICE_WRITE')
     ) AS g (RoleName, PermissionCode)
JOIN Roles r       ON r.RoleName = g.RoleName
JOIN Permissions p ON p.PermissionCode = g.PermissionCode
ON CONFLICT DO NOTHING;

INSERT INTO Service (ServiceName, Category, UnitPrice) VALUES
    ('Chest X-Ray', 'Radiology', 1500.00),
    ('Ultrasound',  'Radiology', 2500.00),
    ('Dressing',    'Procedure',  300.00)
ON CONFLICT DO NOTHING;
