-- ============================================================
-- DEMO DATA
-- ============================================================

-- ------------------------------------------------------------
-- 1. LOGINS
-- ------------------------------------------------------------
INSERT INTO Users (Username, Useremail, Passwordhash)
SELECT
    V.Username,
    V.Useremail,
    V.Passwordhash
FROM (
    VALUES
    (
        'dr.otieno',
        'dr.otieno@hospital.local',
        '$2a$10$Om1FzFvBFTTdliJKLEMRAeRx2XLEw4JH8kYoDKaBRkk/EUAmv5Qli'
    ),
    (
        'reception',
        'reception@hospital.local',
        '$2a$10$Om1FzFvBFTTdliJKLEMRAeRx2XLEw4JH8kYoDKaBRkk/EUAmv5Qli'
    ),
    (
        'accountant',
        'accountant@hospital.local',
        '$2a$10$Om1FzFvBFTTdliJKLEMRAeRx2XLEw4JH8kYoDKaBRkk/EUAmv5Qli'
    )
) AS V (Username, Useremail, Passwordhash)
WHERE NOT EXISTS (
    SELECT 1 FROM Users U
    WHERE U.Username = V.Username
);

-- ------------------------------------------------------------
-- 2. STAFF (linked to the logins above)
-- ------------------------------------------------------------
INSERT INTO Staff (
    Userid, Employeeid, Firstname, Lastname, Employeetypeid,
    Employmenttypeid, Jobtitle, Departmentid, Hiredate, Salary
)
SELECT
    U.Userid,
    V.Employeeid,
    V.Firstname,
    V.Lastname,
    Et.Employeetypeid,
    Emt.Employmenttypeid,
    V.Jobtitle,
    D.Departmentid,
    V.Hiredate,
    V.Salary
FROM (
    VALUES
    (
        'dr.otieno',
        'EMP-0101',
        'Mary',
        'Otieno',
        'Doctor',
        'General Practitioner',
        'Outpatient',
        DATE '2024-03-01',
        250000.00
    ),
    (
        'reception',
        'EMP-0102',
        'Grace',
        'Wanjiku',
        'Receptionist',
        'Front Desk Receptionist',
        'Outpatient',
        DATE '2024-06-15',
        60000.00
    ),
    (
        'accountant',
        'EMP-0103',
        'Peter',
        'Kamau',
        'Accountant',
        'Billing Officer',
        'Finance',
        DATE '2024-09-01',
        90000.00
    )
)
    AS V (
        Username,
        Employeeid,
        Firstname,
        Lastname,
        Typename,
        Jobtitle,
        Departmentname,
        Hiredate,
        Salary
    )
JOIN Users U ON U.Username = V.Username
JOIN Employeetypes Et ON Et.Typename = V.Typename
JOIN Employmenttypes Emt ON Emt.Typename = 'Full-time'
JOIN Departments D ON D.Departmentname = V.Departmentname
WHERE NOT EXISTS (
    SELECT 1 FROM Staff S
    WHERE S.Employeeid = V.Employeeid
);

-- ------------------------------------------------------------
-- 3. ROLES
-- ------------------------------------------------------------
INSERT INTO Staffroles (Staffid, Rolesid, Departmentid, Validfrom)
SELECT
    S.Staffid,
    R.Rolesid,
    S.Departmentid,
    CURRENT_DATE
FROM (
    VALUES
    ('EMP-0101', 'DOCTOR'),
    ('EMP-0102', 'RECEPTIONIST'),
    ('EMP-0103', 'ACCOUNTANT')
) AS V (Employeeid, Rolename)
JOIN Staff S ON S.Employeeid = V.Employeeid
JOIN Roles R ON R.Rolename = V.Rolename
WHERE NOT EXISTS (
    SELECT 1 FROM Staffroles Sr
    WHERE
        Sr.Staffid = S.Staffid
        AND Sr.Rolesid = R.Rolesid
        AND Sr.Validto IS NULL
);

-- Dr Otieno heads Outpatient (only if nobody does yet)
UPDATE Departments
SET
    Headofdepartment = (
        SELECT Staffid FROM Staff
        WHERE Employeeid = 'EMP-0101'
    )
WHERE
    Departmentname = 'Outpatient'
    AND Headofdepartment IS NULL;

-- ------------------------------------------------------------
-- 4. DOCTOR AND WEEKLY SCHEDULE (Mon to Fri, 09:00-12:00 and 14:00-17:00)
-- ------------------------------------------------------------
INSERT INTO Doctor (Staffid, Speciality, Consultationfee)
SELECT
    S.Staffid,
    'General Medicine',
    1500.00
FROM Staff S
WHERE
    S.Employeeid = 'EMP-0101'
    AND NOT EXISTS (
        SELECT 1 FROM Doctor D
        WHERE D.Staffid = S.Staffid
    );

INSERT INTO Doctorschedule (Doctorid, Scheduleday, Starttime, Endtime)
SELECT
    D.Doctorid,
    Day.Scheduleday,
    Block.Starttime,
    Block.Endtime
FROM Doctor D
JOIN Staff S ON S.Staffid = D.Staffid AND S.Employeeid = 'EMP-0101'
CROSS JOIN
    (VALUES ('MONDAY'), ('TUESDAY'), ('WEDNESDAY'), ('THURSDAY'), ('FRIDAY'))
        AS Day (Scheduleday)
CROSS JOIN (VALUES (TIME '09:00', TIME '12:00'), (TIME '14:00', TIME '17:00'))
    AS Block (Starttime, Endtime)
WHERE NOT EXISTS (
    SELECT 1 FROM Doctorschedule Ds
    WHERE
        Ds.Doctorid = D.Doctorid
        AND Ds.Scheduleday = Day.Scheduleday
        AND Ds.Starttime = Block.Starttime
);

-- ------------------------------------------------------------
-- 5. PATIENTS (fictional; MRNs come from the same sequence the API uses)
-- ------------------------------------------------------------
INSERT INTO Patient (
    Mrn, Fullname, Dob, Gender, Phone, Emergencycontact, Nationalid
)
SELECT
    'MRN-' || LPAD(NEXTVAL('patient_mrn_seq')::text, 6, '0'),
    V.Fullname,
    V.Dob,
    V.Gender,
    V.Phone,
    V.Emergencycontact,
    V.Nationalid
FROM (
    VALUES
    (
        'Wanjiru Mwangi',
        DATE '1990-04-12',
        'FEMALE',
        '+254700000101',
        'Jane Mwangi +254700000201',
        '30000001'
    ),
    (
        'Otieno Odhiambo',
        DATE '1985-09-30',
        'MALE',
        '+254700000102',
        'Achieng Odhiambo +254700000202',
        '30000002'
    ),
    (
        'Amina Hassan',
        DATE '1998-01-22',
        'FEMALE',
        '+254700000103',
        'Yusuf Hassan +254700000203',
        '30000003'
    ),
    (
        'Kiprop Chebet',
        DATE '1972-11-05',
        'MALE',
        '+254700000104',
        'Mercy Chebet +254700000204',
        '30000004'
    ),
    (
        'Njeri Kariuki',
        DATE '2015-07-18',
        'FEMALE',
        '+254700000105',
        'Samuel Kariuki +254700000205',
        '30000005'
    )
) AS V (Fullname, Dob, Gender, Phone, Emergencycontact, Nationalid)
WHERE NOT EXISTS (
    SELECT 1
    FROM Patient P
    WHERE P.Nationalid = V.Nationalid OR P.Phone = V.Phone
);
