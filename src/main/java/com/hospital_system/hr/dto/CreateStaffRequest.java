package com.hospital_system.hr.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record CreateStaffRequest(
    @NotBlank @Size(max = 30) String employeeId,
    @NotBlank @Size(max = 50) String firstName,
    @NotBlank @Size(max = 50) String lastName,
    @NotNull Integer employeeTypeId,
    @NotNull Integer employmentTypeId,
    @NotBlank @Size(max = 100) String jobTitle,
    @NotNull Integer departmentId,
    @NotNull @PastOrPresent LocalDate hireDate,
    @NotNull @DecimalMin("0.00") BigDecimal salary) {}
