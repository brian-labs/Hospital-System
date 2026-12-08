package com.hospital_system.finance.dto;

import com.hospital_system.finance.entity.InvoiceState;
import java.math.BigDecimal;
import java.util.List;

public record InvoiceStatementResponse(
    Integer invoiceId,
    Integer patientId,
    BigDecimal netAmount,
    BigDecimal amountPaid,
    BigDecimal balance,
    InvoiceState status,
    List<PaymentResponse> payments) {}
