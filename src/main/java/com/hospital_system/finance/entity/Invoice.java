package com.hospital_system.finance.entity;

import com.hospital_system.common.domain.BaseEntity;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "Invoices")
@AttributeOverride(name = "id", column = @Column(name = "Invoiceid"))
public class Invoice extends BaseEntity {

  @Column(name = "Patientid", nullable = false, updatable = false)
  private Integer patientId;

  @Column(name = "Appointmentid", updatable = false)
  private Integer appointmentId;

  @Column(name = "InvoiceDate", nullable = false, updatable = false)
  private Instant invoiceDate;

  @Column(name = "TotalAmount", nullable = false, precision = 12, scale = 2, updatable = false)
  private BigDecimal totalAmount;

  @Column(name = "DiscountAmount", nullable = false, precision = 12, scale = 2, updatable = false)
  private BigDecimal discountAmount;

  @Column(name = "TaxAmount", nullable = false, precision = 12, scale = 2, updatable = false)
  private BigDecimal taxAmount;

  @Column(name = "NetAmount", nullable = false, precision = 12, scale = 2, updatable = false)
  private BigDecimal netAmount;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "Invoicestatusid", nullable = false)
  private InvoiceStatus status;

  @OneToMany(mappedBy = "invoice", cascade = CascadeType.ALL, orphanRemoval = true)
  private List<InvoiceItem> items = new ArrayList<>();

  protected Invoice() {}

  public Invoice(
      Integer patientId,
      Integer appointmentId,
      Instant invoiceDate,
      BigDecimal discountAmount,
      InvoiceStatus status,
      List<InvoiceItem> items) {
    this.patientId = patientId;
    this.appointmentId = appointmentId;
    this.invoiceDate = invoiceDate;
    this.status = status;
    this.totalAmount = totalOf(items);
    this.discountAmount = discountAmount;
    this.taxAmount = BigDecimal.ZERO.setScale(2);
    this.netAmount = totalAmount.subtract(discountAmount).add(taxAmount);
    for (InvoiceItem item : items) {
      item.attachTo(this);
      this.items.add(item);
    }
  }

  public static BigDecimal totalOf(List<InvoiceItem> items) {
    return items.stream()
        .map(InvoiceItem::getSubtotal)
        .reduce(BigDecimal.ZERO.setScale(2), BigDecimal::add);
  }

  public Integer getPatientId() {
    return patientId;
  }

  public Integer getAppointmentId() {
    return appointmentId;
  }

  public Instant getInvoiceDate() {
    return invoiceDate;
  }

  public BigDecimal getTotalAmount() {
    return totalAmount;
  }

  public BigDecimal getDiscountAmount() {
    return discountAmount;
  }

  public BigDecimal getTaxAmount() {
    return taxAmount;
  }

  public BigDecimal getNetAmount() {
    return netAmount;
  }

  public InvoiceStatus getStatus() {
    return status;
  }

  public InvoiceState getState() {
    return InvoiceState.valueOf(status.getStatusName());
  }

  public List<InvoiceItem> getItems() {
    return List.copyOf(items);
  }

  public void changeStatus(InvoiceStatus status) {
    this.status = status;
  }
}
