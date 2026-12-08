package com.hospital_system.finance.repository;

import com.hospital_system.finance.entity.BillableService;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BillableServiceRepository extends JpaRepository<BillableService, Integer> {

  boolean existsByServiceNameIgnoreCase(String serviceName);
}
