package com.hospital_system.finance.dto;

import com.hospital_system.finance.entity.InvoiceItem;
import java.math.BigDecimal;

public record InvoiceItemResponse(
    Integer invoiceItemId,
    Integer serviceId,
    String description,
    int quantity,
    BigDecimal unitPrice,
    BigDecimal subtotal) {

  public static InvoiceItemResponse from(InvoiceItem i) {
    return new InvoiceItemResponse(
        i.getId(),
        i.getServiceId(),
        i.getDescription(),
        i.getQuantity(),
        i.getUnitPrice(),
        i.getSubtotal());
  }
}
