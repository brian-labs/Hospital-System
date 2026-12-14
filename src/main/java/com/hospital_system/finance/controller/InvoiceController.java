package com.hospital_system.finance.controller;

import com.hospital_system.common.api.ApiResponse;
import com.hospital_system.common.api.PageResponse;
import com.hospital_system.finance.dto.CreateInvoiceRequest;
import com.hospital_system.finance.dto.InvoiceResponse;
import com.hospital_system.finance.dto.InvoiceSummaryResponse;
import com.hospital_system.finance.entity.InvoiceState;
import com.hospital_system.finance.service.InvoiceService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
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
@RequestMapping("/api/invoices")
public class InvoiceController {

  private final InvoiceService invoiceService;

  public InvoiceController(InvoiceService invoiceService) {
    this.invoiceService = invoiceService;
  }

  @PreAuthorize("hasAuthority('INVOICE_WRITE')")
  @PostMapping
  public ResponseEntity<ApiResponse<InvoiceResponse>> create(
      @Valid @RequestBody CreateInvoiceRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(ApiResponse.ok(invoiceService.create(request)));
  }

  @PreAuthorize("hasAuthority('INVOICE_WRITE')")
  @PostMapping("/from-appointment/{appointmentId}")
  public ResponseEntity<ApiResponse<InvoiceResponse>> fromAppointment(
      @PathVariable Integer appointmentId) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(ApiResponse.ok(invoiceService.createFromAppointment(appointmentId)));
  }

  @PreAuthorize("hasAuthority('INVOICE_READ')")
  @GetMapping("/{id}")
  public ApiResponse<InvoiceResponse> get(@PathVariable Integer id) {
    return ApiResponse.ok(invoiceService.get(id));
  }

  @PreAuthorize("hasAuthority('INVOICE_READ')")
  @GetMapping
  public ApiResponse<PageResponse<InvoiceSummaryResponse>> list(
      @RequestParam(required = false) Integer patientId,
      @RequestParam(required = false) InvoiceState status,
      @PageableDefault(size = 20, sort = "invoiceDate", direction = Sort.Direction.DESC)
          Pageable pageable) {
    return ApiResponse.ok(PageResponse.from(invoiceService.list(patientId, status, pageable)));
  }

  @PreAuthorize("hasAuthority('INVOICE_WRITE')")
  @PatchMapping("/{id}/cancel")
  public ApiResponse<InvoiceResponse> cancel(@PathVariable Integer id) {
    return ApiResponse.ok(invoiceService.cancel(id));
  }
}
