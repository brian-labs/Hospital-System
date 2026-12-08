package com.hospital_system.outpatient.repository;

import com.hospital_system.outpatient.entity.VisitNote;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VisitNoteRepository extends JpaRepository<VisitNote, Integer> {

  boolean existsByAppointmentId(Integer appointmentId);

  Optional<VisitNote> findByAppointmentId(Integer appointmentId);

  Page<VisitNote> findByPatientId(Integer patientId, Pageable pageable);
}
