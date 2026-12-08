package com.hospital_system.outpatient.dto;

import com.hospital_system.outpatient.entity.ScheduleStatus;
import jakarta.validation.constraints.NotNull;

public record ScheduleStatusRequest(@NotNull ScheduleStatus status) {}
