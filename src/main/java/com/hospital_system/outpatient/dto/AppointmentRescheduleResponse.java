package com.hospital_system.outpatient.dto;

public record AppointmentRescheduleResponse(
    Integer originalAppointmentId,
    Integer replacementAppointmentId,
    AppointmentResponse replacementAppointment) {}
