package com.hospital_system.outpatient.repository;

import com.hospital_system.outpatient.entity.AppointmentStatus;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AppointmentStatusRepository extends JpaRepository<AppointmentStatus, Integer> {

  Optional<AppointmentStatus> findByStatusName(String statusName);
}
