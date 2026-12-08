package com.hospital_system.outpatient.dto;

import com.hospital_system.outpatient.entity.Appointment;
import com.hospital_system.outpatient.entity.AppointmentState;
import java.time.LocalDate;
import java.time.LocalTime;

public record AppointmentResponse(
    Integer appointmentId,
    Integer patientId,
    Integer doctorId,
    LocalDate appointmentDate,
    LocalTime appointmentTime,
    AppointmentState status) {

  public static AppointmentResponse from(Appointment a) {
    return new AppointmentResponse(
        a.getId(),
        a.getPatientId(),
        a.getDoctorId(),
        a.getAppointmentDate(),
        a.getAppointmentTime(),
        a.getState());
  }
}
