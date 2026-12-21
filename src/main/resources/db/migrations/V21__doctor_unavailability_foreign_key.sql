-- ============================================================
--  V21: Doctor_unavailability_foreign_key
-- ============================================================

DELETE FROM DoctorUnavailability
WHERE Doctorid NOT IN (SELECT Doctorid FROM Doctor);
 
ALTER TABLE DoctorUnavailability
    ADD CONSTRAINT fk_doctor_unavailability_doctor
    FOREIGN KEY (Doctorid) REFERENCES Doctor (Doctorid) ON DELETE CASCADE;
