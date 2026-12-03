package com.hospital_system.patient.dto;

import com.hospital_system.common.validation.ValidNationalId;
import com.hospital_system.common.validation.ValidPhone;
import com.hospital_system.patient.entity.Gender;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record RegisterPatientRequest(
    @NotBlank @Size(max = 100) String fullName,
    @NotNull @Past LocalDate dateOfBirth,
    @NotNull Gender gender,
    @NotBlank @ValidPhone String phone,
    @NotBlank @Size(max = 50) String emergencyContact,
    @NotBlank @ValidNationalId String nationalId) {}
