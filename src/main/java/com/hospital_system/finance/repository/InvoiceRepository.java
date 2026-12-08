package com.hospital_system.finance.repository;

import com.hospital_system.finance.entity.Invoice;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface InvoiceRepository extends JpaRepository<Invoice, Integer> {

  boolean existsByAppointmentId(Integer appointmentId);

  @EntityGraph(attributePaths = {"status", "items"})
  Optional<Invoice> findWithDetailsById(Integer id);

  @EntityGraph(attributePaths = "status")
  Page<Invoice> findByPatientId(Integer patientId, Pageable pageable);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select i from Invoice i where i.id = :id")
  Optional<Invoice> findByIdForUpdate(@Param("id") Integer id);
}
