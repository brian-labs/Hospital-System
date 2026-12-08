package com.hospital_system.finance.controller;

import com.hospital_system.common.api.ApiResponse;
import com.hospital_system.finance.dto.InvoiceStatementResponse;
import com.hospital_system.finance.dto.PaymentMethodResponse;
import com.hospital_system.finance.dto.PaymentRequest;
import com.hospital_system.finance.dto.PaymentResponse;
import com.hospital_system.finance.service.PaymentService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class PaymentController {

  private final PaymentService paymentService;

  public PaymentController(PaymentService paymentService) {
    this.paymentService = paymentService;
  }

  @PreAuthorize("hasAuthority('PAYMENT_WRITE')")
  @PostMapping("/api/invoices/{invoiceId}/payments")
  public ResponseEntity<ApiResponse<PaymentResponse>> pay(
      @PathVariable Integer invoiceId, @Valid @RequestBody PaymentRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(ApiResponse.ok(paymentService.pay(invoiceId, request)));
  }

  @PreAuthorize("hasAuthority('PAYMENT_READ')")
  @GetMapping("/api/invoices/{invoiceId}/payments")
  public ApiResponse<InvoiceStatementResponse> statement(@PathVariable Integer invoiceId) {
    return ApiResponse.ok(paymentService.statement(invoiceId));
  }

  @PreAuthorize("hasAuthority('PAYMENT_READ')")
  @GetMapping("/api/payment-methods")
  public ApiResponse<List<PaymentMethodResponse>> methods() {
    return ApiResponse.ok(paymentService.methods());
  }
}
