package com.hospital_system.outpatient.entity;

import com.hospital_system.common.domain.BaseEntity;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalTime;

@Entity
@Table(name = "VisitNote")
@AttributeOverride(name = "id", column = @Column(name = "Visitnoteid"))
public class VisitNote extends BaseEntity {

  // plain ids: patients, doctors and appointments are other aggregates
  @Column(name = "Patientid", nullable = false, updatable = false)
  private Integer patientId;

  @Column(name = "Doctorid", nullable = false, updatable = false)
  private Integer doctorId;

  @Column(name = "Appointmentid", nullable = false, updatable = false)
  private Integer appointmentId;

  @Column(name = "Visitdate", nullable = false, updatable = false)
  private Instant visitDate;

  @Column(name = "AppointmentTime", nullable = false, updatable = false)
  private LocalTime appointmentTime;

  @Column(name = "ChiefComplaint", nullable = false, updatable = false, columnDefinition = "TEXT")
  private String chiefComplaint;

  @Column(name = "Symptoms", nullable = false, updatable = false, columnDefinition = "TEXT")
  private String symptoms;

  @Column(name = "Diagnosis", nullable = false, updatable = false, columnDefinition = "TEXT")
  private String diagnosis;

  @Column(name = "TreatmentPlan", updatable = false, columnDefinition = "TEXT")
  private String treatmentPlan;

  protected VisitNote() {}

  public VisitNote(
      Integer patientId,
      Integer doctorId,
      Integer appointmentId,
      Instant visitDate,
      LocalTime appointmentTime,
      String chiefComplaint,
      String symptoms,
      String diagnosis,
      String treatmentPlan) {
    this.patientId = patientId;
    this.doctorId = doctorId;
    this.appointmentId = appointmentId;
    this.visitDate = visitDate;
    this.appointmentTime = appointmentTime;
    this.chiefComplaint = chiefComplaint;
    this.symptoms = symptoms;
    this.diagnosis = diagnosis;
    this.treatmentPlan = treatmentPlan;
  }

  public Integer getPatientId() {
    return patientId;
  }

  public Integer getDoctorId() {
    return doctorId;
  }

  public Integer getAppointmentId() {
    return appointmentId;
  }

  public Instant getVisitDate() {
    return visitDate;
  }

  public LocalTime getAppointmentTime() {
    return appointmentTime;
  }

  public String getChiefComplaint() {
    return chiefComplaint;
  }

  public String getSymptoms() {
    return symptoms;
  }

  public String getDiagnosis() {
    return diagnosis;
  }

  public String getTreatmentPlan() {
    return treatmentPlan;
  }
}
