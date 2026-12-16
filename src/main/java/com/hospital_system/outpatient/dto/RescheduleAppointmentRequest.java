package com.hospital_system.outpatient.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.time.LocalTime;

public record RescheduleAppointmentRequest(
    @NotNull Integer doctorId,
    @NotNull LocalDate appointmentDate,
    @NotNull LocalTime appointmentTime) {}
