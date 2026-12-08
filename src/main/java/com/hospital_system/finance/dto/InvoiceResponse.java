package com.hospital_system.finance.dto;

import com.hospital_system.finance.entity.Invoice;
import com.hospital_system.finance.entity.InvoiceState;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record InvoiceResponse(
    Integer invoiceId,
    Integer patientId,
    Integer appointmentId,
    Instant invoiceDate,
    List<InvoiceItemResponse> items,
    BigDecimal totalAmount,
    BigDecimal discountAmount,
    BigDecimal taxAmount,
    BigDecimal netAmount,
    InvoiceState status) {

  public static InvoiceResponse from(Invoice i) {
    return new InvoiceResponse(
        i.getId(),
        i.getPatientId(),
        i.getAppointmentId(),
        i.getInvoiceDate(),
        i.getItems().stream().map(InvoiceItemResponse::from).toList(),
        i.getTotalAmount(),
        i.getDiscountAmount(),
        i.getTaxAmount(),
        i.getNetAmount(),
        i.getState());
  }
}
