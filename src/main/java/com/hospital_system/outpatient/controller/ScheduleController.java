package com.hospital_system.outpatient.controller;

import com.hospital_system.common.api.ApiResponse;
import com.hospital_system.outpatient.dto.ScheduleRequest;
import com.hospital_system.outpatient.dto.ScheduleResponse;
import com.hospital_system.outpatient.dto.ScheduleStatusRequest;
import com.hospital_system.outpatient.service.ScheduleService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ScheduleController {

  private final ScheduleService scheduleService;

  public ScheduleController(ScheduleService scheduleService) {
    this.scheduleService = scheduleService;
  }

  @PreAuthorize("hasAuthority('SCHEDULE_WRITE')")
  @PostMapping("/api/doctors/{doctorId}/schedules")
  public ResponseEntity<ApiResponse<ScheduleResponse>> add(
      @PathVariable Integer doctorId, @Valid @RequestBody ScheduleRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(ApiResponse.ok(scheduleService.add(doctorId, request)));
  }

  @PreAuthorize("hasAuthority('SCHEDULE_READ')")
  @GetMapping("/api/doctors/{doctorId}/schedules")
  public ApiResponse<List<ScheduleResponse>> list(@PathVariable Integer doctorId) {
    return ApiResponse.ok(scheduleService.list(doctorId));
  }

  @PreAuthorize("hasAuthority('SCHEDULE_WRITE')")
  @PutMapping("/api/schedules/{id}/status")
  public ApiResponse<ScheduleResponse> changeStatus(
      @PathVariable Integer id, @Valid @RequestBody ScheduleStatusRequest request) {
    return ApiResponse.ok(scheduleService.changeStatus(id, request.status()));
  }

  @PreAuthorize("hasAuthority('SCHEDULE_WRITE')")
  @DeleteMapping("/api/schedules/{id}")
  public ResponseEntity<Void> delete(@PathVariable Integer id) {
    scheduleService.delete(id);
    return ResponseEntity.noContent().build();
  }
}
