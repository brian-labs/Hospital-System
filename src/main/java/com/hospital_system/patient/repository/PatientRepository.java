package com.hospital_system.patient.repository;

import com.hospital_system.patient.entity.Patient;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PatientRepository extends JpaRepository<Patient, Integer> {

  boolean existsByPhone(String phone);

  boolean existsByNationalId(String nationalId);

  boolean existsByPhoneAndIdNot(String phone, Integer id);

  Optional<Patient> findByMrn(String mrn);

  @Query(
      """
      select p from Patient p
      where lower(p.fullName) like lower(concat('%', :q, '%'))
         or p.mrn like concat('%', :q, '%')
         or p.phone like concat('%', :q, '%')
         or p.nationalId like concat('%', :q, '%')
      """)
  Page<Patient> search(@Param("q") String q, Pageable pageable);

  @Query(value = "select nextval('patient_mrn_seq')", nativeQuery = true)
  long nextMrnNumber();
}
