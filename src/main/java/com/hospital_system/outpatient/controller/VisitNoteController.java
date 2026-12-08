package com.hospital_system.outpatient.controller;

import com.hospital_system.common.api.ApiResponse;
import com.hospital_system.common.api.PageResponse;
import com.hospital_system.common.security.CurrentUser;
import com.hospital_system.outpatient.dto.CreateVisitNoteRequest;
import com.hospital_system.outpatient.dto.VisitNoteResponse;
import com.hospital_system.outpatient.service.VisitNoteService;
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
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class VisitNoteController {

  private final VisitNoteService visitNoteService;

  public VisitNoteController(VisitNoteService visitNoteService) {
    this.visitNoteService = visitNoteService;
  }

  @PreAuthorize("hasAuthority('VISITNOTE_WRITE')")
  @PostMapping("/api/appointments/{appointmentId}/visit-note")
  public ResponseEntity<ApiResponse<VisitNoteResponse>> record(
      @PathVariable Integer appointmentId, @Valid @RequestBody CreateVisitNoteRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(
            ApiResponse.ok(
                visitNoteService.record(appointmentId, CurrentUser.get().staffId(), request)));
  }

  @PreAuthorize("hasAuthority('VISITNOTE_READ')")
  @GetMapping("/api/appointments/{appointmentId}/visit-note")
  public ApiResponse<VisitNoteResponse> get(@PathVariable Integer appointmentId) {
    return ApiResponse.ok(visitNoteService.getForAppointment(appointmentId));
  }

  @PreAuthorize("hasAuthority('VISITNOTE_READ')")
  @GetMapping("/api/patients/{patientId}/visit-notes")
  public ApiResponse<PageResponse<VisitNoteResponse>> history(
      @PathVariable Integer patientId,
      @PageableDefault(size = 20, sort = "visitDate", direction = Sort.Direction.DESC)
          Pageable pageable) {
    return ApiResponse.ok(PageResponse.from(visitNoteService.listForPatient(patientId, pageable)));
  }
}
