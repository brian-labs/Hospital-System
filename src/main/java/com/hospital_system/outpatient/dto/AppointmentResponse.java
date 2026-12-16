package com.hospital_system.outpatient.dto;

import com.hospital_system.finance.entity.Invoice;
import com.hospital_system.finance.entity.InvoiceState;
import com.hospital_system.outpatient.entity.Appointment;
import com.hospital_system.outpatient.entity.AppointmentState;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

public record AppointmentResponse(
    Integer appointmentId,
    Integer patientId,
    Integer doctorId,
    LocalDate appointmentDate,
    LocalTime appointmentTime,
    AppointmentState status,
    Integer invoiceId,
    InvoiceState invoiceStatus,
    Integer rescheduledToAppointmentId,
    Integer rescheduledByStaffId,
    Instant rescheduledAt) {

  public static AppointmentResponse from(Appointment appointment, Invoice invoice) {
    return new AppointmentResponse(
        appointment.getId(),
        appointment.getPatientId(),
        appointment.getDoctorId(),
        appointment.getAppointmentDate(),
        appointment.getAppointmentTime(),
        appointment.getState(),
        invoice != null ? invoice.getId() : null,
        invoice != null ? invoice.getState() : null,
        appointment.getRescheduledToAppointmentId(),
        appointment.getRescheduledByStaffId(),
        appointment.getRescheduledAt());
  }
}
