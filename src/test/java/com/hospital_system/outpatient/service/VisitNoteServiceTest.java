package com.hospital_system.outpatient.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.hospital_system.common.exception.BusinessRuleException;
import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.ForbiddenException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.hr.dto.DoctorResponse;
import com.hospital_system.hr.entity.StaffStatus;
import com.hospital_system.hr.service.DoctorService;
import com.hospital_system.outpatient.dto.AppointmentResponse;
import com.hospital_system.outpatient.dto.CreateVisitNoteRequest;
import com.hospital_system.outpatient.dto.VisitNoteResponse;
import com.hospital_system.outpatient.entity.AppointmentState;
import com.hospital_system.outpatient.entity.VisitNote;
import com.hospital_system.outpatient.repository.VisitNoteRepository;
import com.hospital_system.patient.service.PatientService;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class VisitNoteServiceTest {

  @Mock VisitNoteRepository visitNoteRepository;
  @Mock AppointmentService appointmentService;
  @Mock DoctorService doctorService;
  @Mock PatientService patientService;

  private final Clock clock = Clock.fixed(Instant.parse("2026-12-09T08:00:00Z"), ZoneOffset.UTC);
  private VisitNoteService service;

  @BeforeEach
  void setUp() {
    service =
        new VisitNoteService(
            visitNoteRepository, appointmentService, doctorService, patientService, clock);
  }

  private static AppointmentResponse appointment(AppointmentState state) {
    return new AppointmentResponse(
        5,
        1,
        2,
        LocalDate.of(2026, 12, 9),
        LocalTime.of(10, 0),
        state,
        null,
        null,
        null,
        null,
        null);
  }

  private static DoctorResponse doctor(int doctorId) {
    return new DoctorResponse(
        doctorId,
        20,
        "EMP-0002",
        "Mary Otieno",
        "Cardiology",
        new BigDecimal("2500"),
        StaffStatus.ACTIVE);
  }

  private static CreateVisitNoteRequest request() {
    return new CreateVisitNoteRequest(
        " Chest pain ", "Pain for two days", "Angina", " Rest and follow-up ");
  }

  @Test
  void record_unknownAppointment_throwsNotFound() {
    when(appointmentService.get(5)).thenThrow(new NotFoundException("Appointment", 5));

    assertThatThrownBy(() -> service.record(5, 20, request()))
        .isInstanceOf(NotFoundException.class);
  }

  @Test
  void record_whenANoteAlreadyExists_throwsConflict() {
    when(appointmentService.get(5)).thenReturn(appointment(AppointmentState.CHECKED_IN));
    when(visitNoteRepository.existsByAppointmentId(5)).thenReturn(true);

    assertThatThrownBy(() -> service.record(5, 20, request()))
        .isInstanceOf(ConflictException.class);

    verify(visitNoteRepository, never()).save(any(VisitNote.class));
  }

  @Test
  void record_byAUserWhoIsNotADoctor_isForbidden() {
    when(appointmentService.get(5)).thenReturn(appointment(AppointmentState.CHECKED_IN));
    when(doctorService.findByStaffId(1)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> service.record(5, 1, request()))
        .isInstanceOf(ForbiddenException.class);

    verify(visitNoteRepository, never()).save(any(VisitNote.class));
  }

  @Test
  void record_byAnotherDoctor_isForbidden() {
    when(appointmentService.get(5)).thenReturn(appointment(AppointmentState.CHECKED_IN));
    when(doctorService.findByStaffId(30)).thenReturn(Optional.of(doctor(3)));

    assertThatThrownBy(() -> service.record(5, 30, request()))
        .isInstanceOf(ForbiddenException.class);
  }

  @Test
  void record_whenThePatientIsNotCheckedIn_isRejected() {
    when(appointmentService.get(5)).thenReturn(appointment(AppointmentState.BOOKED));
    when(doctorService.findByStaffId(20)).thenReturn(Optional.of(doctor(2)));

    assertThatThrownBy(() -> service.record(5, 20, request()))
        .isInstanceOf(BusinessRuleException.class);

    verify(visitNoteRepository, never()).save(any(VisitNote.class));
  }

  @Test
  void record_byTheTreatingDoctor_savesTheNoteAndCompletesTheAppointment() {
    when(appointmentService.get(5)).thenReturn(appointment(AppointmentState.CHECKED_IN));
    when(doctorService.findByStaffId(20)).thenReturn(Optional.of(doctor(2)));
    when(visitNoteRepository.save(any(VisitNote.class))).thenAnswer(inv -> inv.getArgument(0));

    VisitNoteResponse response = service.record(5, 20, request());

    assertThat(response.chiefComplaint()).isEqualTo("Chest pain");
    assertThat(response.treatmentPlan()).isEqualTo("Rest and follow-up");
    assertThat(response.patientId()).isEqualTo(1);
    assertThat(response.doctorId()).isEqualTo(2);
    verify(appointmentService).changeStatus(5, AppointmentState.COMPLETED);
  }

  @Test
  void getForAppointment_withoutANote_throwsNotFound() {
    when(visitNoteRepository.findByAppointmentId(5)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> service.getForAppointment(5)).isInstanceOf(NotFoundException.class);
  }
}
