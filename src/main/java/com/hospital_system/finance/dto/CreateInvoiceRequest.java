package com.hospital_system.finance.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

public record CreateInvoiceRequest(
    @NotNull Integer patientId,
    @NotEmpty @Size(max = 50) List<@Valid InvoiceItemRequest> items,
    @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal discountAmount) {}
