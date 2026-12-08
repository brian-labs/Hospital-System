package com.hospital_system.finance.entity;

import com.hospital_system.common.domain.BaseEntity;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "PaymentMethod")
@AttributeOverride(name = "id", column = @Column(name = "PaymentMethodid"))
public class PaymentMethod extends BaseEntity {

  public static final String CASH = "CASH";

  @Column(name = "MethodName", nullable = false, length = 50)
  private String methodName;

  protected PaymentMethod() {}

  public PaymentMethod(String methodName) {
    this.methodName = methodName;
  }

  public String getMethodName() {
    return methodName;
  }

  public boolean requiresReference() {
    return !CASH.equals(methodName);
  }
}
