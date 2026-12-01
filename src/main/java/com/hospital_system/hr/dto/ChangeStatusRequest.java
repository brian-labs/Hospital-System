package com.hospital_system.hr.dto;

import com.hospital_system.hr.entity.StaffStatus;
import jakarta.validation.constraints.NotNull;

public record ChangeStatusRequest(@NotNull StaffStatus status) {}
