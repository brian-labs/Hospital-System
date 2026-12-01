package com.hospital_system.hr.controller;

import com.hospital_system.common.api.ApiResponse;
import com.hospital_system.common.api.PageResponse;
import com.hospital_system.common.security.CurrentUser;
import com.hospital_system.hr.dto.ChangeStatusRequest;
import com.hospital_system.hr.dto.CreateStaffRequest;
import com.hospital_system.hr.dto.StaffResponse;
import com.hospital_system.hr.dto.UpdateStaffRequest;
import com.hospital_system.hr.service.StaffService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/staff")
public class StaffController {

  private final StaffService staffService;

  public StaffController(StaffService staffService) {
    this.staffService = staffService;
  }

  /** Salary is shown only to callers with STAFF_SALARY_READ. */
  private static StaffResponse view(StaffResponse response) {
    return CurrentUser.hasAuthority("STAFF_SALARY_READ") ? response : response.withoutSalary();
  }

  @PreAuthorize("hasAuthority('STAFF_WRITE')")
  @PostMapping
  public ResponseEntity<ApiResponse<StaffResponse>> create(
      @Valid @RequestBody CreateStaffRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(ApiResponse.ok(view(staffService.create(request))));
  }

  @PreAuthorize("hasAuthority('STAFF_READ')")
  @GetMapping("/{id}")
  public ApiResponse<StaffResponse> get(@PathVariable Integer id) {
    return ApiResponse.ok(view(staffService.get(id)));
  }

  @PreAuthorize("hasAuthority('STAFF_READ')")
  @GetMapping
  public ApiResponse<PageResponse<StaffResponse>> list(
      @RequestParam(required = false) Integer departmentId,
      @PageableDefault(size = 20) Pageable pageable) {
    return ApiResponse.ok(
        PageResponse.from(staffService.list(departmentId, pageable).map(StaffController::view)));
  }

  @PreAuthorize("hasAuthority('STAFF_WRITE')")
  @PutMapping("/{id}")
  public ApiResponse<StaffResponse> update(
      @PathVariable Integer id, @Valid @RequestBody UpdateStaffRequest request) {
    return ApiResponse.ok(view(staffService.update(id, request)));
  }

  @PreAuthorize("hasAuthority('STAFF_WRITE')")
  @PatchMapping("/{id}/status")
  public ApiResponse<StaffResponse> changeStatus(
      @PathVariable Integer id, @Valid @RequestBody ChangeStatusRequest request) {
    return ApiResponse.ok(view(staffService.changeStatus(id, request.status())));
  }

  @PreAuthorize("hasAuthority('STAFF_WRITE')")
  @PutMapping("/{id}/user/{userId}")
  public ApiResponse<StaffResponse> linkUser(
      @PathVariable Integer id, @PathVariable Integer userId) {
    return ApiResponse.ok(view(staffService.linkUser(id, userId)));
  }
}
