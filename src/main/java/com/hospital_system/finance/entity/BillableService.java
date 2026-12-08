package com.hospital_system.finance.entity;

import com.hospital_system.common.domain.BaseEntity;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.math.BigDecimal;

@Entity
@Table(name = "Service")
@AttributeOverride(name = "id", column = @Column(name = "Serviceid"))
public class BillableService extends BaseEntity {

  @Column(name = "ServiceName", nullable = false, length = 100)
  private String serviceName;

  @Column(name = "Category", nullable = false, length = 50)
  private String category;

  @Column(name = "UnitPrice", nullable = false, precision = 10, scale = 2)
  private BigDecimal unitPrice;

  protected BillableService() {}

  public BillableService(String serviceName, String category, BigDecimal unitPrice) {
    this.serviceName = serviceName;
    this.category = category;
    this.unitPrice = unitPrice;
  }

  public String getServiceName() {
    return serviceName;
  }

  public String getCategory() {
    return category;
  }

  public BigDecimal getUnitPrice() {
    return unitPrice;
  }

  public void update(String category, BigDecimal unitPrice) {
    this.category = category;
    this.unitPrice = unitPrice;
  }
}
