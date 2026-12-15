package com.hospital_system.outpatient.repository;

import com.hospital_system.outpatient.entity.DoctorUnavailability;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DoctorUnavailabilityRepository
    extends JpaRepository<DoctorUnavailability, Integer> {

  List<DoctorUnavailability> findByDoctorIdAndUnavailableDate(
      Integer doctorId, LocalDate unavailableDate);

  List<DoctorUnavailability> findByDoctorId(Integer doctorId);
}
