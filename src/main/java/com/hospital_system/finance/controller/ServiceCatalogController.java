package com.hospital_system.finance.controller;

import com.hospital_system.common.api.ApiResponse;
import com.hospital_system.finance.dto.CreateServiceRequest;
import com.hospital_system.finance.dto.ServiceResponse;
import com.hospital_system.finance.dto.UpdateServiceRequest;
import com.hospital_system.finance.service.ServiceCatalogService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/services")
public class ServiceCatalogController {

  private final ServiceCatalogService catalogService;

  public ServiceCatalogController(ServiceCatalogService catalogService) {
    this.catalogService = catalogService;
  }

  @PreAuthorize("hasAuthority('SERVICE_WRITE')")
  @PostMapping
  public ResponseEntity<ApiResponse<ServiceResponse>> create(
      @Valid @RequestBody CreateServiceRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(ApiResponse.ok(catalogService.create(request)));
  }

  @PreAuthorize("hasAuthority('SERVICE_READ')")
  @GetMapping
  public ApiResponse<List<ServiceResponse>> list() {
    return ApiResponse.ok(catalogService.list());
  }

  @PreAuthorize("hasAuthority('SERVICE_WRITE')")
  @PutMapping("/{id}")
  public ApiResponse<ServiceResponse> update(
      @PathVariable Integer id, @Valid @RequestBody UpdateServiceRequest request) {
    return ApiResponse.ok(catalogService.update(id, request));
  }
}
