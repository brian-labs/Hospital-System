package com.hospital_system.hr.dto;

import com.hospital_system.hr.entity.Doctor;
import com.hospital_system.hr.entity.StaffStatus;
import java.math.BigDecimal;

public record DoctorResponse(
    Integer doctorId,
    Integer staffId,
    String employeeId,
    String fullName,
    String speciality,
    BigDecimal consultationFee,
    StaffStatus staffStatus) {

  public static DoctorResponse from(Doctor d) {
    return new DoctorResponse(
        d.getId(),
        d.getStaff().getId(),
        d.getStaff().getEmployeeId(),
        d.getStaff().getFirstName() + " " + d.getStaff().getLastName(),
        d.getSpeciality(),
        d.getConsultationFee(),
        d.getStaff().getStatus());
  }
}
