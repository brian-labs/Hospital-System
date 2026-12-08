package com.hospital_system.finance.repository;

import com.hospital_system.finance.entity.Payment;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PaymentRepository extends JpaRepository<Payment, Integer> {

  boolean existsByTransactionReference(String transactionReference);

  @Query("select sum(p.amountPaid) from Payment p where p.invoiceId = :invoiceId")
  BigDecimal sumPaid(@Param("invoiceId") Integer invoiceId);

  @EntityGraph(attributePaths = "method")
  List<Payment> findByInvoiceIdOrderByPaymentDateAsc(Integer invoiceId);
}
