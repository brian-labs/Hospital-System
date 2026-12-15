package com.hospital_system.outpatient.repository;

import com.hospital_system.outpatient.entity.Appointment;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AppointmentRepository extends JpaRepository<Appointment, Integer> {

  boolean existsByDoctorIdAndAppointmentDateAndAppointmentTimeAndActiveTrue(
      Integer doctorId, LocalDate date, LocalTime time);

  boolean existsByPatientIdAndAppointmentDateAndAppointmentTimeAndActiveTrue(
      Integer patientId, LocalDate date, LocalTime time);

  @Override
  @EntityGraph(attributePaths = "status")
  Page<Appointment> findAll(Pageable pageable);

  @EntityGraph(attributePaths = "status")
  Page<Appointment> findByDoctorId(Integer doctorId, Pageable pageable);

  @EntityGraph(attributePaths = "status")
  Page<Appointment> findByDoctorIdAndAppointmentDate(
      Integer doctorId, LocalDate date, Pageable pageable);

  @EntityGraph(attributePaths = "status")
  Page<Appointment> findByPatientId(Integer patientId, Pageable pageable);

  @EntityGraph(attributePaths = "status")
  Page<Appointment> findByAppointmentDate(LocalDate date, Pageable pageable);

  @EntityGraph(attributePaths = "status")
  Page<Appointment> findByPatientIdAndAppointmentDate(
      Integer patientId, LocalDate date, Pageable pageable);

  @EntityGraph(attributePaths = "status")
  Page<Appointment> findByDoctorIdAndPatientId(
      Integer doctorId, Integer patientId, Pageable pageable);

  @EntityGraph(attributePaths = "status")
  Page<Appointment> findByDoctorIdAndPatientIdAndAppointmentDate(
      Integer doctorId, Integer patientId, LocalDate date, Pageable pageable);

  @EntityGraph(attributePaths = "status")
  List<Appointment> findByDoctorIdAndAppointmentDateGreaterThanEqualAndActiveTrue(
      Integer doctorId, LocalDate date);
}
