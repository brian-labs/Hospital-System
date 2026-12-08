package com.hospital_system.finance.dto;

import com.hospital_system.finance.entity.InvoiceState;
import com.hospital_system.finance.entity.Payment;
import java.math.BigDecimal;
import java.time.Instant;

public record PaymentResponse(
    Integer paymentId,
    Integer invoiceId,
    Instant paymentDate,
    BigDecimal amountPaid,
    String paymentMethod,
    String transactionReference,
    InvoiceState invoiceStatus,
    BigDecimal balance) {

  public static PaymentResponse from(Payment p, InvoiceState invoiceStatus, BigDecimal balance) {
    return new PaymentResponse(
        p.getId(),
        p.getInvoiceId(),
        p.getPaymentDate(),
        p.getAmountPaid(),
        p.getMethod().getMethodName(),
        p.getTransactionReference(),
        invoiceStatus,
        balance);
  }
}
