package com.hospital_system.outpatient.entity;

import com.hospital_system.common.domain.BaseEntity;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalTime;

@Entity
@Table(name = "Appointment")
@AttributeOverride(name = "id", column = @Column(name = "Appointmentid"))
public class Appointment extends BaseEntity {

  // plain ids: patients and doctors belong to other modules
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

  // false once cancelled or no-show; the partial unique indexes only cover active rows
  @Column(name = "Active", nullable = false)
  private boolean active;

  protected Appointment() {}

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

  public void changeStatus(AppointmentStatus status) {
    this.status = status;
    this.active = AppointmentState.valueOf(status.getStatusName()).isActive();
  }
}
