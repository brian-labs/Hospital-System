package com.hospital_system.outpatient.controller;

import com.hospital_system.common.api.ApiResponse;
import com.hospital_system.common.api.PageResponse;
import com.hospital_system.common.security.CurrentUser;
import com.hospital_system.outpatient.dto.AppointmentRescheduleHistoryResponse;
import com.hospital_system.outpatient.dto.AppointmentRescheduleResponse;
import com.hospital_system.outpatient.dto.AppointmentResponse;
import com.hospital_system.outpatient.dto.BookAppointmentRequest;
import com.hospital_system.outpatient.dto.ChangeAppointmentStatusRequest;
import com.hospital_system.outpatient.dto.RescheduleAppointmentRequest;
import com.hospital_system.outpatient.service.AppointmentService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentController {

  private final AppointmentService appointmentService;

  public AppointmentController(AppointmentService appointmentService) {
    this.appointmentService = appointmentService;
  }

  @PreAuthorize("hasAuthority('APPOINTMENT_WRITE')")
  @PostMapping
  public ResponseEntity<ApiResponse<AppointmentResponse>> book(
      @Valid @RequestBody BookAppointmentRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(ApiResponse.ok(appointmentService.book(request)));
  }

  @PreAuthorize("hasAuthority('APPOINTMENT_READ')")
  @GetMapping("/{id}")
  public ApiResponse<AppointmentResponse> get(@PathVariable Integer id) {
    return ApiResponse.ok(appointmentService.get(id));
  }

  @PreAuthorize("hasAuthority('APPOINTMENT_READ')")
  @GetMapping
  public ApiResponse<PageResponse<AppointmentResponse>> list(
      @RequestParam(required = false) Integer doctorId,
      @RequestParam(required = false) Integer patientId,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
      @PageableDefault(
              size = 20,
              sort = {"appointmentDate", "appointmentTime"},
              direction = Sort.Direction.ASC)
          Pageable pageable) {
    return ApiResponse.ok(
        PageResponse.from(appointmentService.list(doctorId, patientId, date, pageable)));
  }

  @PreAuthorize("hasAuthority('APPOINTMENT_WRITE')")
  @PatchMapping("/{id}/status")
  public ApiResponse<AppointmentResponse> changeStatus(
      @PathVariable Integer id, @Valid @RequestBody ChangeAppointmentStatusRequest request) {
    return ApiResponse.ok(appointmentService.changeStatus(id, request.status()));
  }

  @PreAuthorize("hasAuthority('APPOINTMENT_RESCHEDULE')")
  @PostMapping("/{id}/reschedule")
  public ApiResponse<AppointmentRescheduleResponse> reschedule(
      @PathVariable Integer id, @Valid @RequestBody RescheduleAppointmentRequest request) {

    return ApiResponse.ok(appointmentService.reschedule(id, CurrentUser.get().staffId(), request));
  }

  @PreAuthorize("hasAuthority('APPOINTMENT_RESCHEDULE')")
  @GetMapping("/reschedule-required")
  public ApiResponse<PageResponse<AppointmentResponse>> listRequiringReschedule(
      @PageableDefault(
              size = 20,
              sort = {"appointmentDate", "appointmentTime"},
              direction = Sort.Direction.ASC)
          Pageable pageable) {

    return ApiResponse.ok(PageResponse.from(appointmentService.listRequiringReschedule(pageable)));
  }

  @PreAuthorize("hasAuthority('APPOINTMENT_RESCHEDULE')")
  @GetMapping("/reschedule-history")
  public ApiResponse<PageResponse<AppointmentRescheduleHistoryResponse>> listRescheduleHistory(
      @PageableDefault(size = 20, sort = "rescheduledAt", direction = Sort.Direction.DESC)
          Pageable pageable) {
    return ApiResponse.ok(PageResponse.from(appointmentService.listRescheduleHistory(pageable)));
  }
}
