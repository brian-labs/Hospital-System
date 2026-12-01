package com.hospital_system.hr.controller;

import com.hospital_system.common.api.ApiResponse;
import com.hospital_system.hr.dto.DepartmentRequest;
import com.hospital_system.hr.dto.DepartmentResponse;
import com.hospital_system.hr.service.DepartmentService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/departments")
public class DepartmentController {

  private final DepartmentService departmentService;

  public DepartmentController(DepartmentService departmentService) {
    this.departmentService = departmentService;
  }

  @PreAuthorize("hasAuthority('DEPARTMENT_WRITE')")
  @PostMapping
  public ResponseEntity<ApiResponse<DepartmentResponse>> create(
      @Valid @RequestBody DepartmentRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(ApiResponse.ok(departmentService.create(request)));
  }

  @PreAuthorize("hasAuthority('DEPARTMENT_READ')")
  @GetMapping
  public ApiResponse<List<DepartmentResponse>> list() {
    return ApiResponse.ok(departmentService.list());
  }

  @PreAuthorize("hasAuthority('DEPARTMENT_READ')")
  @GetMapping("/{id}")
  public ApiResponse<DepartmentResponse> get(@PathVariable Integer id) {
    return ApiResponse.ok(departmentService.get(id));
  }

  @PreAuthorize("hasAuthority('DEPARTMENT_WRITE')")
  @PutMapping("/{id}")
  public ApiResponse<DepartmentResponse> rename(
      @PathVariable Integer id, @Valid @RequestBody DepartmentRequest request) {
    return ApiResponse.ok(departmentService.rename(id, request));
  }

  @PreAuthorize("hasAuthority('DEPARTMENT_WRITE')")
  @PutMapping("/{id}/head/{staffId}")
  public ApiResponse<DepartmentResponse> assignHead(
      @PathVariable Integer id, @PathVariable Integer staffId) {
    return ApiResponse.ok(departmentService.assignHead(id, staffId));
  }
}
