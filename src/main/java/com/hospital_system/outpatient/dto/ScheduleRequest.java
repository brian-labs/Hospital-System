package com.hospital_system.outpatient.dto;

import com.hospital_system.outpatient.entity.ScheduleDay;
import jakarta.validation.constraints.NotNull;
import java.time.LocalTime;

public record ScheduleRequest(
    @NotNull ScheduleDay scheduleDay, @NotNull LocalTime startTime, @NotNull LocalTime endTime) {}
