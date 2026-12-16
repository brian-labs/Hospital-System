package com.hospital_system.outpatient.entity;

import com.hospital_system.common.domain.BaseEntity;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

@Entity
@Table(name = "Appointment")
@AttributeOverride(name = "id", column = @Column(name = "Appointmentid"))
public class Appointment extends BaseEntity {

  // Patients and doctors belong to separate modules.
  // Their IDs are stored directly instead of creating cross-module relationships.
  @Column(name = "Patientid", nullable = false, updatable = false)
  private Integer patientId;

  @Column(name = "Doctorid", nullable = false, updatable = false)
  private Integer doctorId;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "Appointmentstatusid", nullable = false)
  private AppointmentStatus status;

  @Column(name = "AppointmentDate", nullable = false, updatable = false)
  private LocalDate appointmentDate;

  @Column(name = "AppointmentTime", nullable = false, updatable = false)
  private LocalTime appointmentTime;

  // False when the appointment no longer reserves its original slot.
  @Column(name = "Active", nullable = false)
  private boolean active;

  // References the new appointment created during rescheduling.
  @Column(name = "RescheduledToAppointmentId", unique = true)
  private Integer rescheduledToAppointmentId;

  @Column(name = "RescheduledByStaffId")
  private Integer rescheduledByStaffId;

  @Column(name = "RescheduledAt")
  private Instant rescheduledAt;

  protected Appointment() {}

  // Used when creating normal and replacement appointments.
  public Appointment(
      Integer patientId,
      Integer doctorId,
      AppointmentStatus status,
      LocalDate appointmentDate,
      LocalTime appointmentTime) {

    this.patientId = patientId;
    this.doctorId = doctorId;
    this.appointmentDate = appointmentDate;
    this.appointmentTime = appointmentTime;
    this.rescheduledToAppointmentId = null;

    changeStatus(status);
  }

  public Integer getPatientId() {
    return patientId;
  }

  public Integer getDoctorId() {
    return doctorId;
  }

  public AppointmentStatus getStatus() {
    return status;
  }

  public AppointmentState getState() {
    return AppointmentState.valueOf(status.getStatusName());
  }

  public LocalDate getAppointmentDate() {
    return appointmentDate;
  }

  public LocalTime getAppointmentTime() {
    return appointmentTime;
  }

  public boolean isActive() {
    return active;
  }

  public Integer getRescheduledToAppointmentId() {
    return rescheduledToAppointmentId;
  }

  public Integer getRescheduledByStaffId() {
    return rescheduledByStaffId;
  }

  public Instant getRescheduledAt() {
    return rescheduledAt;
  }

  public void changeStatus(AppointmentStatus status) {
    if (status == null) {
      throw new IllegalArgumentException("Appointment status cannot be null");
    }

    this.status = status;
    this.active = AppointmentState.valueOf(status.getStatusName()).isActive();
  }

  public void linkReplacement(
      Integer replacementAppointmentId, Integer staffId, Instant rescheduledAt) {

    if (getState() != AppointmentState.RESCHEDULE_REQUIRED) {
      throw new IllegalStateException("Only appointments requiring rescheduling can be replaced");
    }

    if (replacementAppointmentId == null || staffId == null || rescheduledAt == null) {
      throw new IllegalArgumentException(
          "Replacement ID, staff ID and rescheduling time are required");
    }

    if (rescheduledToAppointmentId != null) {
      throw new IllegalStateException("This appointment already has a replacement");
    }

    this.rescheduledToAppointmentId = replacementAppointmentId;
    this.rescheduledByStaffId = staffId;
    this.rescheduledAt = rescheduledAt;
  }
}
