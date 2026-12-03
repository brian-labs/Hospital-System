package com.hospital_system.patient.event;

import com.hospital_system.common.events.DomainEvent;

public class PatientRegistered extends DomainEvent {

  private final Integer patientId;
  private final String mrn;

  public PatientRegistered(Integer patientId, String mrn) {
    this.patientId = patientId;
    this.mrn = mrn;
  }

  public Integer getPatientId() {
    return patientId;
  }

  public String getMrn() {
    return mrn;
  }
}
