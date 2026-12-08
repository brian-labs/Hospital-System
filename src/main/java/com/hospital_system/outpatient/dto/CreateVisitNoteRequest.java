package com.hospital_system.outpatient.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateVisitNoteRequest(
    @NotBlank @Size(max = 2000) String chiefComplaint,
    @NotBlank @Size(max = 4000) String symptoms,
    @NotBlank @Size(max = 2000) String diagnosis,
    @Size(max = 4000) String treatmentPlan) {}
