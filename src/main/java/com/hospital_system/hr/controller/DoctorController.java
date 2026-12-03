package com.hospital_system.hr.controller;

import com.hospital_system.common.api.ApiResponse;
import com.hospital_system.common.api.PageResponse;
import com.hospital_system.hr.dto.CreateDoctorRequest;
import com.hospital_system.hr.dto.DoctorResponse;
import com.hospital_system.hr.dto.UpdateDoctorRequest;
import com.hospital_system.hr.service.DoctorService;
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
@RequestMapping("/api/doctors")
public class DoctorController {

  private final DoctorService doctorService;

  public DoctorController(DoctorService doctorService) {
    this.doctorService = doctorService;
  }

  @PreAuthorize("hasAuthority('DOCTOR_WRITE')")
  @PostMapping
  public ResponseEntity<ApiResponse<DoctorResponse>> create(
      @Valid @RequestBody CreateDoctorRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(ApiResponse.ok(doctorService.create(request)));
  }

  @PreAuthorize("hasAuthority('DOCTOR_READ')")
  @GetMapping
  public ApiResponse<PageResponse<DoctorResponse>> list(
      @RequestParam(required = false) String speciality,
      @PageableDefault(size = 20, sort = "id", direction = Sort.Direction.ASC) Pageable pageable) {
    return ApiResponse.ok(PageResponse.from(doctorService.list(speciality, pageable)));
  }

  @PreAuthorize("hasAuthority('DOCTOR_READ')")
  @GetMapping("/{id}")
  public ApiResponse<DoctorResponse> get(@PathVariable Integer id) {
    return ApiResponse.ok(doctorService.get(id));
  }

  @PreAuthorize("hasAuthority('DOCTOR_WRITE')")
  @PutMapping("/{id}")
  public ApiResponse<DoctorResponse> update(
      @PathVariable Integer id, @Valid @RequestBody UpdateDoctorRequest request) {
    return ApiResponse.ok(doctorService.update(id, request));
  }
}
