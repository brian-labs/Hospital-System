package com.hospital_system.hr.controller;

import com.hospital_system.common.api.ApiResponse;
import com.hospital_system.hr.dto.LookupResponse;
import com.hospital_system.hr.service.LookupService;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class LookupController {

  private final LookupService lookupService;

  public LookupController(LookupService lookupService) {
    this.lookupService = lookupService;
  }

  @PreAuthorize("hasAuthority('STAFF_READ')")
  @GetMapping("/api/employee-types")
  public ApiResponse<List<LookupResponse>> employeeTypes() {
    return ApiResponse.ok(lookupService.employeeTypes());
  }

  @PreAuthorize("hasAuthority('STAFF_READ')")
  @GetMapping("/api/employment-types")
  public ApiResponse<List<LookupResponse>> employmentTypes() {
    return ApiResponse.ok(lookupService.employmentTypes());
  }
}
