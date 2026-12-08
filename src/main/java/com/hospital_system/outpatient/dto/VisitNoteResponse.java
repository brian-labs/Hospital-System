package com.hospital_system.outpatient.dto;

import com.hospital_system.outpatient.entity.VisitNote;
import java.time.Instant;

public record VisitNoteResponse(
    Integer visitNoteId,
    Integer appointmentId,
    Integer patientId,
    Integer doctorId,
    Instant visitDate,
    String chiefComplaint,
    String symptoms,
    String diagnosis,
    String treatmentPlan) {

  public static VisitNoteResponse from(VisitNote n) {
    return new VisitNoteResponse(
        n.getId(),
        n.getAppointmentId(),
        n.getPatientId(),
        n.getDoctorId(),
        n.getVisitDate(),
        n.getChiefComplaint(),
        n.getSymptoms(),
        n.getDiagnosis(),
        n.getTreatmentPlan());
  }
}
