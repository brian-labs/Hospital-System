package com.hospital_system.finance.repository;

import com.hospital_system.finance.entity.InvoiceStatus;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvoiceStatusRepository extends JpaRepository<InvoiceStatus, Integer> {

  Optional<InvoiceStatus> findByStatusName(String statusName);
}
