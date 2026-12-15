package com.hospital_system.outpatient.controller;

import com.hospital_system.common.api.ApiResponse;
import com.hospital_system.outpatient.dto.DoctorUnavailabilityRequest;
import com.hospital_system.outpatient.dto.DoctorUnavailabilityResponse;
import com.hospital_system.outpatient.service.DoctorUnavailabilityService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class DoctorUnavailabilityController {

  private final DoctorUnavailabilityService service;

  public DoctorUnavailabilityController(DoctorUnavailabilityService service) {
    this.service = service;
  }

  @PreAuthorize("hasAuthority('SCHEDULE_WRITE')")
  @PostMapping("/doctors/{doctorId}/unavailability")
  public ResponseEntity<ApiResponse<DoctorUnavailabilityResponse>> add(
      @PathVariable Integer doctorId, @Valid @RequestBody DoctorUnavailabilityRequest request) {

    return ResponseEntity.status(HttpStatus.CREATED)
        .body(ApiResponse.ok(service.add(doctorId, request)));
  }

  @PreAuthorize("hasAuthority('SCHEDULE_READ')")
  @GetMapping("/doctors/{doctorId}/unavailability")
  public ApiResponse<List<DoctorUnavailabilityResponse>> list(@PathVariable Integer doctorId) {

    return ApiResponse.ok(service.list(doctorId));
  }

  @PreAuthorize("hasAuthority('SCHEDULE_WRITE')")
  @DeleteMapping("/doctor-unavailability/{id}")
  public ResponseEntity<Void> delete(@PathVariable Integer id) {
    service.delete(id);
    return ResponseEntity.noContent().build();
  }
}
