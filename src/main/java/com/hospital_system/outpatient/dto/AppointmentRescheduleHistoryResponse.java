package com.hospital_system.outpatient.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

public record AppointmentRescheduleHistoryResponse(
    Integer originalAppointmentId,
    Integer replacementAppointmentId,
    Integer patientId,
    Integer originalDoctorId,
    LocalDate originalAppointmentDate,
    LocalTime originalAppointmentTime,
    Integer replacementDoctorId,
    LocalDate replacementAppointmentDate,
    LocalTime replacementAppointmentTime,
    Integer rescheduledByStaffId,
    String rescheduledByStaffName,
    Instant rescheduledAt) {}
