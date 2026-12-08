package com.hospital_system.hr.repository;

import com.hospital_system.hr.entity.Doctor;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DoctorRepository extends JpaRepository<Doctor, Integer> {

  boolean existsByStaffId(Integer staffId);

  Optional<Doctor> findByStaffId(Integer staffId);

  @Override
  @EntityGraph(attributePaths = "staff")
  Page<Doctor> findAll(Pageable pageable);

  @EntityGraph(attributePaths = "staff")
  Page<Doctor> findBySpecialityContainingIgnoreCase(String speciality, Pageable pageable);
}
