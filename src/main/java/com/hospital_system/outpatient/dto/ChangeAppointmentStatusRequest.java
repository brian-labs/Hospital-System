package com.hospital_system.outpatient.dto;

import com.hospital_system.outpatient.entity.AppointmentState;
import jakarta.validation.constraints.NotNull;

public record ChangeAppointmentStatusRequest(@NotNull AppointmentState status) {}
