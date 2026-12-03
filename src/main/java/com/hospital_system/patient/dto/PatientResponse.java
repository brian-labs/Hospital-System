package com.hospital_system.patient.dto;

import com.hospital_system.patient.entity.Gender;
import com.hospital_system.patient.entity.Patient;
import java.time.LocalDate;
import java.time.Period;

public record PatientResponse(
    Integer patientId,
    String mrn,
    String fullName,
    LocalDate dateOfBirth,
    int age,
    Gender gender,
    String phone,
    String emergencyContact,
    String nationalId,
    Integer insuranceId) {

  public static PatientResponse from(Patient p, LocalDate today) {
    return new PatientResponse(
        p.getId(),
        p.getMrn(),
        p.getFullName(),
        p.getDateOfBirth(),
        Period.between(p.getDateOfBirth(), today).getYears(),
        p.getGender(),
        p.getPhone(),
        p.getEmergencyContact(),
        p.getNationalId(),
        p.getInsuranceId());
  }

  public PatientResponse withMaskedNationalId() {
    String masked =
        nationalId == null || nationalId.length() <= 3
            ? "***"
            : "****" + nationalId.substring(nationalId.length() - 3);
    return new PatientResponse(
        patientId,
        mrn,
        fullName,
        dateOfBirth,
        age,
        gender,
        phone,
        emergencyContact,
        masked,
        insuranceId);
  }
}
