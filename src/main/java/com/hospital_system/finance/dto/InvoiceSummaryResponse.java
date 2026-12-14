package com.hospital_system.finance.dto;

import com.hospital_system.finance.entity.Invoice;
import com.hospital_system.finance.entity.InvoiceState;
import java.math.BigDecimal;
import java.time.Instant;

public record InvoiceSummaryResponse(
    Integer invoiceId,
    Integer patientId,
    String patientName,
    String patientMrn,
    Instant invoiceDate,
    BigDecimal netAmount,
    InvoiceState status) {

  public static InvoiceSummaryResponse from(Invoice i, String patientName, String patientMrn) {
    return new InvoiceSummaryResponse(
        i.getId(),
        i.getPatientId(),
        patientName,
        patientMrn,
        i.getInvoiceDate(),
        i.getNetAmount(),
        i.getState());
  }
}
