package com.hospital_system.finance.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record InvoiceItemRequest(
    Integer serviceId,
    @Size(max = 255) String description,
    @NotNull @Min(1) @Max(1000) Integer quantity,
    @DecimalMin("0.00") @Digits(integer = 8, fraction = 2) BigDecimal unitPrice) {}
