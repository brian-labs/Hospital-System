package com.hospital_system.finance.dto;

import com.hospital_system.finance.entity.PaymentMethod;

public record PaymentMethodResponse(Integer paymentMethodId, String methodName) {

  public static PaymentMethodResponse from(PaymentMethod m) {
    return new PaymentMethodResponse(m.getId(), m.getMethodName());
  }
}
