package com.hospital_system.patient.controller;

import com.hospital_system.common.api.ApiResponse;
import com.hospital_system.common.api.PageResponse;
import com.hospital_system.common.security.CurrentUser;
import com.hospital_system.patient.dto.PatientResponse;
import com.hospital_system.patient.dto.RegisterPatientRequest;
import com.hospital_system.patient.dto.UpdatePatientRequest;
import com.hospital_system.patient.service.PatientService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/patients")
public class PatientController {

  private final PatientService patientService;

  public PatientController(PatientService patientService) {
    this.patientService = patientService;
  }

  /** Only staff who register or edit patients see the full national id. */
  private static PatientResponse view(PatientResponse response) {
    return CurrentUser.hasAuthority("PATIENT_WRITE") ? response : response.withMaskedNationalId();
  }

  @PreAuthorize("hasAuthority('PATIENT_WRITE')")
  @PostMapping
  public ResponseEntity<ApiResponse<PatientResponse>> register(
      @Valid @RequestBody RegisterPatientRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(ApiResponse.ok(view(patientService.register(request))));
  }

  @PreAuthorize("hasAuthority('PATIENT_READ')")
  @GetMapping("/{id}")
  public ApiResponse<PatientResponse> get(@PathVariable Integer id) {
    return ApiResponse.ok(view(patientService.get(id)));
  }

  @PreAuthorize("hasAuthority('PATIENT_READ')")
  @GetMapping("/mrn/{mrn}")
  public ApiResponse<PatientResponse> getByMrn(@PathVariable String mrn) {
    return ApiResponse.ok(view(patientService.getByMrn(mrn)));
  }

  @PreAuthorize("hasAuthority('PATIENT_READ')")
  @GetMapping
  public ApiResponse<PageResponse<PatientResponse>> list(
      @RequestParam(required = false) String q,
      @PageableDefault(size = 20, sort = "id", direction = Sort.Direction.DESC) Pageable pageable) {
    return ApiResponse.ok(
        PageResponse.from(patientService.list(q, pageable).map(PatientController::view)));
  }

  @PreAuthorize("hasAuthority('PATIENT_WRITE')")
  @PutMapping("/{id}")
  public ApiResponse<PatientResponse> update(
      @PathVariable Integer id, @Valid @RequestBody UpdatePatientRequest request) {
    return ApiResponse.ok(view(patientService.update(id, request)));
  }
}
