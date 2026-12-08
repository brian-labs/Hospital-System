package com.hospital_system.finance.dto;

import com.hospital_system.finance.entity.BillableService;
import java.math.BigDecimal;

public record ServiceResponse(
    Integer serviceId, String serviceName, String category, BigDecimal unitPrice) {

  public static ServiceResponse from(BillableService s) {
    return new ServiceResponse(s.getId(), s.getServiceName(), s.getCategory(), s.getUnitPrice());
  }
}
