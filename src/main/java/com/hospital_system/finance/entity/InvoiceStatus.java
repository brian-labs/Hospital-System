package com.hospital_system.finance.entity;

import com.hospital_system.common.domain.BaseEntity;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "InvoiceStatus")
@AttributeOverride(name = "id", column = @Column(name = "Invoicestatusid"))
public class InvoiceStatus extends BaseEntity {

  @Column(name = "StatusName", nullable = false, length = 30)
  private String statusName;

  protected InvoiceStatus() {}

  public InvoiceStatus(String statusName) {
    this.statusName = statusName;
  }

  public String getStatusName() {
    return statusName;
  }
}
