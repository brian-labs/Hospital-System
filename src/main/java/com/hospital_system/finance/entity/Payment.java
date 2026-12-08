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
import java.time.Instant;

@Entity
@Table(name = "Payment")
@AttributeOverride(name = "id", column = @Column(name = "Paymentid"))
public class Payment extends BaseEntity {

  @Column(name = "Invoiceid", nullable = false, updatable = false)
  private Integer invoiceId;

  @Column(name = "PaymentDate", nullable = false, updatable = false)
  private Instant paymentDate;

  @Column(name = "AmountPaid", nullable = false, precision = 12, scale = 2, updatable = false)
  private BigDecimal amountPaid;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "PaymentMethodid", nullable = false, updatable = false)
  private PaymentMethod method;

  @Column(name = "TransactionReference", length = 100, updatable = false)
  private String transactionReference;

  protected Payment() {}

  public Payment(
      Integer invoiceId,
      Instant paymentDate,
      BigDecimal amountPaid,
      PaymentMethod method,
      String transactionReference) {
    this.invoiceId = invoiceId;
    this.paymentDate = paymentDate;
    this.amountPaid = amountPaid;
    this.method = method;
    this.transactionReference = transactionReference;
  }

  public Integer getInvoiceId() {
    return invoiceId;
  }

  public Instant getPaymentDate() {
    return paymentDate;
  }

  public BigDecimal getAmountPaid() {
    return amountPaid;
  }

  public PaymentMethod getMethod() {
    return method;
  }

  public String getTransactionReference() {
    return transactionReference;
  }
}
