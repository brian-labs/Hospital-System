package com.hospital_system.finance.entity;

import com.hospital_system.common.domain.BaseEntity;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.math.RoundingMode;

@Entity
@Table(name = "InvoiceItem")
@AttributeOverride(name = "id", column = @Column(name = "Invoiceitemid"))
public class InvoiceItem extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "Invoiceid", nullable = false, updatable = false)
  private Invoice invoice;

  @Column(name = "Serviceid", updatable = false)
  private Integer serviceId;

  @Column(name = "Description", nullable = false, length = 255, updatable = false)
  private String description;

  @Column(name = "Quantity", nullable = false, updatable = false)
  private int quantity;

  @Column(name = "UnitPrice", nullable = false, precision = 10, scale = 2, updatable = false)
  private BigDecimal unitPrice;

  @Column(name = "Subtotal", nullable = false, precision = 12, scale = 2, updatable = false)
  private BigDecimal subtotal;

  protected InvoiceItem() {}

  public InvoiceItem(Integer serviceId, String description, int quantity, BigDecimal unitPrice) {
    this.serviceId = serviceId;
    this.description = description;
    this.quantity = quantity;
    this.unitPrice = unitPrice.setScale(2, RoundingMode.HALF_UP);
    this.subtotal = this.unitPrice.multiply(BigDecimal.valueOf(quantity));
  }

  void attachTo(Invoice invoice) {
    this.invoice = invoice;
  }

  public Integer getServiceId() {
    return serviceId;
  }

  public String getDescription() {
    return description;
  }

  public int getQuantity() {
    return quantity;
  }

  public BigDecimal getUnitPrice() {
    return unitPrice;
  }

  public BigDecimal getSubtotal() {
    return subtotal;
  }
}
