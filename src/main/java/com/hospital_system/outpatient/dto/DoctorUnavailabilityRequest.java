package com.hospital_system.outpatient.dto;

import java.time.LocalDate;
import java.time.LocalTime;

public record DoctorUnavailabilityRequest(
    LocalDate unavailableDate, LocalTime startTime, LocalTime endTime, String reason) {}
