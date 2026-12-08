package com.hospital_system.outpatient.service;

import com.hospital_system.common.exception.BusinessRuleException;
import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.ForbiddenException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.hr.dto.DoctorResponse;
import com.hospital_system.hr.service.DoctorService;
import com.hospital_system.outpatient.dto.AppointmentResponse;
import com.hospital_system.outpatient.dto.CreateVisitNoteRequest;
import com.hospital_system.outpatient.dto.VisitNoteResponse;
import com.hospital_system.outpatient.entity.AppointmentState;
import com.hospital_system.outpatient.entity.VisitNote;
import com.hospital_system.outpatient.repository.VisitNoteRepository;
import com.hospital_system.patient.service.PatientService;
import java.time.Clock;
import java.time.Instant;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class VisitNoteService {

  private final VisitNoteRepository visitNoteRepository;
  private final AppointmentService appointmentService;
  private final DoctorService doctorService;
  private final PatientService patientService;
  private final Clock clock;

  public VisitNoteService(
      VisitNoteRepository visitNoteRepository,
      AppointmentService appointmentService,
      DoctorService doctorService,
      PatientService patientService,
      Clock clock) {
    this.visitNoteRepository = visitNoteRepository;
    this.appointmentService = appointmentService;
    this.doctorService = doctorService;
    this.patientService = patientService;
    this.clock = clock;
  }

  @Transactional
  public VisitNoteResponse record(
      Integer appointmentId, Integer staffId, CreateVisitNoteRequest request) {
    AppointmentResponse appointment = appointmentService.get(appointmentId);

    if (visitNoteRepository.existsByAppointmentId(appointmentId)) {
      throw new ConflictException("A visit note already exists for this appointment");
    }

    DoctorResponse doctor =
        (staffId == null
                ? java.util.Optional.<DoctorResponse>empty()
                : doctorService.findByStaffId(staffId))
            .orElseThrow(() -> new ForbiddenException("Only doctors can record visit notes"));
    if (!doctor.doctorId().equals(appointment.doctorId())) {
      throw new ForbiddenException("Only the treating doctor can record this visit note");
    }

    if (appointment.status() != AppointmentState.CHECKED_IN) {
      throw new BusinessRuleException(
          "The patient must be checked in before a visit note is recorded");
    }

    VisitNote saved =
        visitNoteRepository.save(
            new VisitNote(
                appointment.patientId(),
                appointment.doctorId(),
                appointmentId,
                Instant.now(clock),
                appointment.appointmentTime(),
                request.chiefComplaint().trim(),
                request.symptoms().trim(),
                request.diagnosis().trim(),
                request.treatmentPlan() == null || request.treatmentPlan().isBlank()
                    ? null
                    : request.treatmentPlan().trim()));

    appointmentService.changeStatus(appointmentId, AppointmentState.COMPLETED);
    return VisitNoteResponse.from(saved);
  }

  @Transactional(readOnly = true)
  public VisitNoteResponse getForAppointment(Integer appointmentId) {
    return visitNoteRepository
        .findByAppointmentId(appointmentId)
        .map(VisitNoteResponse::from)
        .orElseThrow(() -> new NotFoundException("Visit note for appointment", appointmentId));
  }

  @Transactional(readOnly = true)
  public Page<VisitNoteResponse> listForPatient(Integer patientId, Pageable pageable) {
    patientService.get(patientId); // NotFoundException for an unknown patient
    return visitNoteRepository.findByPatientId(patientId, pageable).map(VisitNoteResponse::from);
  }
}
