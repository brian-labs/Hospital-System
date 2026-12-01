package com.hospital_system.hr.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record UpdateStaffRequest(
    @NotBlank @Size(max = 50) String firstName,
    @NotBlank @Size(max = 50) String lastName,
    @NotNull Integer employeeTypeId,
    @NotNull Integer employmentTypeId,
    @NotBlank @Size(max = 100) String jobTitle,
    @NotNull Integer departmentId,
    @NotNull @DecimalMin("0.00") BigDecimal salary) {}
