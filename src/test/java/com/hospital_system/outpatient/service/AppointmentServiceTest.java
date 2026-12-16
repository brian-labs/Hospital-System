package com.hospital_system.outpatient.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.hospital_system.common.exception.BusinessRuleException;
import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.finance.entity.Invoice;
import com.hospital_system.finance.entity.InvoiceState;
import com.hospital_system.finance.entity.InvoiceStatus;
import com.hospital_system.finance.repository.InvoiceRepository;
import com.hospital_system.hr.entity.Staff;
import com.hospital_system.hr.repository.StaffRepository;
import com.hospital_system.hr.service.DoctorService;
import com.hospital_system.outpatient.dto.AppointmentRescheduleHistoryResponse;
import com.hospital_system.outpatient.dto.AppointmentResponse;
import com.hospital_system.outpatient.dto.BookAppointmentRequest;
import com.hospital_system.outpatient.dto.RescheduleAppointmentRequest;
import com.hospital_system.outpatient.entity.Appointment;
import com.hospital_system.outpatient.entity.AppointmentState;
import com.hospital_system.outpatient.entity.AppointmentStatus;
import com.hospital_system.outpatient.repository.AppointmentRepository;
import com.hospital_system.outpatient.repository.AppointmentStatusRepository;
import com.hospital_system.outpatient.repository.DoctorUnavailabilityRepository;
import com.hospital_system.patient.service.PatientService;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class AppointmentServiceTest {

  @Mock AppointmentRepository appointmentRepository;
  @Mock AppointmentStatusRepository statusRepository;
  @Mock PatientService patientService;
  @Mock DoctorService doctorService;
  @Mock ScheduleService scheduleService;
  @Mock InvoiceRepository invoiceRepository;
  @Mock DoctorUnavailabilityRepository unavailabilityRepository;
  @Mock StaffRepository staffRepository;
  @Mock Staff staff;

  // "now" is Wednesday 9 December 2026, 08:00
  private final Clock clock = Clock.fixed(Instant.parse("2026-12-09T08:00:00Z"), ZoneOffset.UTC);

  private static final LocalDate TODAY = LocalDate.of(2026, 12, 9);
  private static final LocalDate NEXT_MONDAY = LocalDate.of(2026, 12, 14);
  private static final Integer STAFF_ID = 1;

  private static RescheduleAppointmentRequest rescheduleRequest(
      Integer doctorId, LocalDate date, String time) {
    return new RescheduleAppointmentRequest(doctorId, date, LocalTime.parse(time));
  }

  private AppointmentService service;

  @BeforeEach
  void setUp() {
    service =
        new AppointmentService(
            appointmentRepository,
            staffRepository,
            statusRepository,
            patientService,
            doctorService,
            scheduleService,
            clock,
            invoiceRepository,
            unavailabilityRepository);
  }

  private static AppointmentStatus status(AppointmentState state) {
    return new AppointmentStatus(state.name());
  }

  private static Appointment appointment(AppointmentState state, LocalDate date, String time) {
    Appointment appointment = new Appointment(1, 2, status(state), date, LocalTime.parse(time));
    ReflectionTestUtils.setField(appointment, "id", 10);
    return appointment;
  }

  private static BookAppointmentRequest request(LocalDate date, String time) {
    return new BookAppointmentRequest(1, 2, date, LocalTime.parse(time));
  }

  // ---------- booking ----------

  @Test
  void book_inThePast_isRejected() {
    assertThatThrownBy(() -> service.book(request(TODAY, "07:30")))
        .isInstanceOf(BusinessRuleException.class);

    verify(appointmentRepository, never()).save(any(Appointment.class));
  }

  @Test
  void book_notOnTheHourOrHalfHour_isRejected() {
    assertThatThrownBy(() -> service.book(request(NEXT_MONDAY, "09:10")))
        .isInstanceOf(BusinessRuleException.class);
  }

  @Test
  void book_whenDoctorHasNoAvailableSlot_isRejected() {
    when(scheduleService.isAvailable(2, DayOfWeek.MONDAY, LocalTime.of(9, 0))).thenReturn(false);

    assertThatThrownBy(() -> service.book(request(NEXT_MONDAY, "09:00")))
        .isInstanceOf(BusinessRuleException.class);

    verify(appointmentRepository, never()).save(any(Appointment.class));
  }

  @Test
  void book_doctorAlreadyBooked_throwsConflict() {
    when(scheduleService.isAvailable(2, DayOfWeek.MONDAY, LocalTime.of(9, 0))).thenReturn(true);
    when(appointmentRepository.existsByDoctorIdAndAppointmentDateAndAppointmentTimeAndActiveTrue(
            2, NEXT_MONDAY, LocalTime.of(9, 0)))
        .thenReturn(true);

    assertThatThrownBy(() -> service.book(request(NEXT_MONDAY, "09:00")))
        .isInstanceOf(ConflictException.class);

    verify(appointmentRepository, never()).save(any(Appointment.class));
  }

  @Test
  void book_patientAlreadyBooked_throwsConflict() {
    when(scheduleService.isAvailable(2, DayOfWeek.MONDAY, LocalTime.of(9, 0))).thenReturn(true);
    when(appointmentRepository.existsByPatientIdAndAppointmentDateAndAppointmentTimeAndActiveTrue(
            1, NEXT_MONDAY, LocalTime.of(9, 0)))
        .thenReturn(true);

    assertThatThrownBy(() -> service.book(request(NEXT_MONDAY, "09:00")))
        .isInstanceOf(ConflictException.class);

    verify(appointmentRepository, never()).save(any(Appointment.class));
  }

  @Test
  void book_validRequest_savesABookedActiveAppointment() {
    when(scheduleService.isAvailable(2, DayOfWeek.MONDAY, LocalTime.of(9, 0))).thenReturn(true);
    when(statusRepository.findByStatusName("BOOKED"))
        .thenReturn(Optional.of(status(AppointmentState.BOOKED)));
    when(appointmentRepository.save(any(Appointment.class))).thenAnswer(inv -> inv.getArgument(0));

    AppointmentResponse response = service.book(request(NEXT_MONDAY, "09:00"));

    assertThat(response.status()).isEqualTo(AppointmentState.BOOKED);
    assertThat(response.patientId()).isEqualTo(1);
    assertThat(response.doctorId()).isEqualTo(2);
  }

  // ---------- status changes ----------

  @Test
  void changeStatus_unknownAppointment_throwsNotFound() {
    when(appointmentRepository.findById(99)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> service.changeStatus(99, AppointmentState.CANCELLED))
        .isInstanceOf(NotFoundException.class);
  }

  @Test
  void changeStatus_bookedStraightToCompleted_isRejected() {
    when(appointmentRepository.findById(10))
        .thenReturn(Optional.of(appointment(AppointmentState.BOOKED, TODAY, "10:00")));

    assertThatThrownBy(() -> service.changeStatus(10, AppointmentState.COMPLETED))
        .isInstanceOf(BusinessRuleException.class);
  }

  @Test
  void checkIn_onAnotherDay_isRejected() {
    when(appointmentRepository.findById(10))
        .thenReturn(Optional.of(appointment(AppointmentState.BOOKED, NEXT_MONDAY, "10:00")));

    assertThatThrownBy(() -> service.changeStatus(10, AppointmentState.CHECKED_IN))
        .isInstanceOf(BusinessRuleException.class);
  }

  @Test
  void checkIn_onTheAppointmentDay_works() {
    when(appointmentRepository.findById(10))
        .thenReturn(Optional.of(appointment(AppointmentState.BOOKED, TODAY, "10:00")));
    when(statusRepository.findByStatusName("CHECKED_IN"))
        .thenReturn(Optional.of(status(AppointmentState.CHECKED_IN)));

    AppointmentResponse response = service.changeStatus(10, AppointmentState.CHECKED_IN);

    assertThat(response.status()).isEqualTo(AppointmentState.CHECKED_IN);
  }

  @Test
  void noShow_beforeTheAppointmentTime_isRejected() {
    when(appointmentRepository.findById(10))
        .thenReturn(Optional.of(appointment(AppointmentState.BOOKED, TODAY, "10:00")));

    assertThatThrownBy(() -> service.changeStatus(10, AppointmentState.NO_SHOW))
        .isInstanceOf(BusinessRuleException.class);
  }

  @Test
  void cancel_freesTheSlot() {
    Appointment booked = appointment(AppointmentState.BOOKED, NEXT_MONDAY, "09:00");

    when(appointmentRepository.findById(10)).thenReturn(Optional.of(booked));
    when(statusRepository.findByStatusName("CANCELLED"))
        .thenReturn(Optional.of(status(AppointmentState.CANCELLED)));

    service.changeStatus(10, AppointmentState.CANCELLED);

    assertThat(booked.isActive()).isFalse();
    assertThat(booked.getState()).isEqualTo(AppointmentState.CANCELLED);
  }

  // ---------- staff-assisted rescheduling ----------

  @Test
  void reschedule_validRequest_createsReplacementAndRecordsAudit() {
    Appointment original = appointment(AppointmentState.RESCHEDULE_REQUIRED, NEXT_MONDAY, "09:00");

    when(appointmentRepository.findByIdForUpdate(10)).thenReturn(Optional.of(original));
    when(scheduleService.isAvailable(3, DayOfWeek.MONDAY, LocalTime.of(10, 0))).thenReturn(true);
    when(unavailabilityRepository.findByDoctorIdAndUnavailableDate(3, NEXT_MONDAY))
        .thenReturn(List.of());
    when(statusRepository.findByStatusName("BOOKED"))
        .thenReturn(Optional.of(status(AppointmentState.BOOKED)));
    when(statusRepository.findByStatusName("CANCELLED"))
        .thenReturn(Optional.of(status(AppointmentState.CANCELLED)));

    when(appointmentRepository.save(any(Appointment.class)))
        .thenAnswer(invocation -> {
          Appointment replacement = invocation.getArgument(0);
          ReflectionTestUtils.setField(replacement, "id", 11);
          return replacement;
        });

    var response = service.reschedule(10, STAFF_ID, rescheduleRequest(3, NEXT_MONDAY, "10:00"));

    assertThat(response.originalAppointmentId()).isEqualTo(10);
    assertThat(response.replacementAppointmentId()).isEqualTo(11);
    assertThat(response.replacementAppointment().patientId()).isEqualTo(1);
    assertThat(response.replacementAppointment().doctorId()).isEqualTo(3);
    assertThat(response.replacementAppointment().status()).isEqualTo(AppointmentState.BOOKED);

    assertThat(original.getState()).isEqualTo(AppointmentState.CANCELLED);
    assertThat(original.isActive()).isFalse();
    assertThat(original.getRescheduledToAppointmentId()).isEqualTo(11);
    assertThat(original.getRescheduledByStaffId()).isEqualTo(STAFF_ID);
    assertThat(original.getRescheduledAt()).isEqualTo(clock.instant());

    verify(appointmentRepository).findByIdForUpdate(10);
    verify(appointmentRepository).save(any(Appointment.class));
  }

  @Test
  void reschedule_originalNotMarkedForRescheduling_isRejected() {
    Appointment original = appointment(AppointmentState.BOOKED, NEXT_MONDAY, "09:00");

    when(appointmentRepository.findByIdForUpdate(10)).thenReturn(Optional.of(original));

    assertThatThrownBy(
            () -> service.reschedule(10, STAFF_ID, rescheduleRequest(3, NEXT_MONDAY, "10:00")))
        .isInstanceOf(BusinessRuleException.class);

    verify(appointmentRepository, never()).save(any(Appointment.class));
  }

  @Test
  void reschedule_alreadyLinkedAppointment_isRejected() {
    Appointment original = appointment(AppointmentState.RESCHEDULE_REQUIRED, NEXT_MONDAY, "09:00");
    original.linkReplacement(12, STAFF_ID, Instant.parse("2026-12-16T08:00:00Z"));

    when(appointmentRepository.findByIdForUpdate(10)).thenReturn(Optional.of(original));

    assertThatThrownBy(
            () -> service.reschedule(10, STAFF_ID, rescheduleRequest(3, NEXT_MONDAY, "10:00")))
        .isInstanceOf(BusinessRuleException.class);

    verify(appointmentRepository, never()).save(any(Appointment.class));
  }

  @Test
  void reschedule_unavailableReplacementSlot_isRejectedAndOriginalRemainsUnchanged() {
    Appointment original = appointment(AppointmentState.RESCHEDULE_REQUIRED, NEXT_MONDAY, "09:00");

    when(appointmentRepository.findByIdForUpdate(10)).thenReturn(Optional.of(original));
    when(scheduleService.isAvailable(3, DayOfWeek.MONDAY, LocalTime.of(10, 0))).thenReturn(false);

    assertThatThrownBy(
            () -> service.reschedule(10, STAFF_ID, rescheduleRequest(3, NEXT_MONDAY, "10:00")))
        .isInstanceOf(BusinessRuleException.class);

    assertThat(original.getState()).isEqualTo(AppointmentState.RESCHEDULE_REQUIRED);
    assertThat(original.isActive()).isTrue();
    assertThat(original.getRescheduledToAppointmentId()).isNull();
    assertThat(original.getRescheduledByStaffId()).isNull();
    assertThat(original.getRescheduledAt()).isNull();

    verify(appointmentRepository, never()).save(any(Appointment.class));
  }

  // ---------- listing ----------

  private static final Pageable PAGE = PageRequest.of(0, 20);

  @Test
  void list_withOnlyADate_filtersByThatDate() {
    Page<Appointment> day =
        new PageImpl<>(List.of(appointment(AppointmentState.BOOKED, TODAY, "09:00")));

    when(appointmentRepository.findByAppointmentDate(TODAY, PAGE)).thenReturn(day);

    Page<AppointmentResponse> result = service.list(null, null, TODAY, PAGE);

    assertThat(result.getTotalElements()).isEqualTo(1);
    verify(appointmentRepository, never()).findAll(any(Pageable.class));
  }

  @Test
  void list_withADateAndNothingBooked_isEmpty() {
    when(appointmentRepository.findByAppointmentDate(TODAY, PAGE)).thenReturn(Page.empty());

    assertThat(service.list(null, null, TODAY, PAGE).getContent()).isEmpty();
  }

  @Test
  void list_withPatientAndDate_appliesBoth() {
    when(appointmentRepository.findByPatientIdAndAppointmentDate(1, TODAY, PAGE))
        .thenReturn(Page.empty());

    service.list(null, 1, TODAY, PAGE);

    verify(appointmentRepository).findByPatientIdAndAppointmentDate(1, TODAY, PAGE);
    verify(appointmentRepository, never()).findByPatientId(any(), any());
  }

  @Test
  void list_withDoctorAndPatient_appliesBoth() {
    when(appointmentRepository.findByDoctorIdAndPatientId(2, 1, PAGE)).thenReturn(Page.empty());

    service.list(2, 1, null, PAGE);

    verify(appointmentRepository).findByDoctorIdAndPatientId(2, 1, PAGE);
    verify(appointmentRepository, never()).findByDoctorId(any(), any());
  }

  @Test
  void list_withEveryFilter_appliesAllThree() {
    when(appointmentRepository.findByDoctorIdAndPatientIdAndAppointmentDate(2, 1, TODAY, PAGE))
        .thenReturn(Page.empty());

    service.list(2, 1, TODAY, PAGE);

    verify(appointmentRepository).findByDoctorIdAndPatientIdAndAppointmentDate(2, 1, TODAY, PAGE);
  }

  // ---------- rescheduling queue ----------

  @Test
  void listRequiringReschedule_returnsInvoiceDetailsForQueuedAppointments() {
    Appointment requiringReschedule =
        appointment(AppointmentState.RESCHEDULE_REQUIRED, NEXT_MONDAY, "09:00");

    Page<Appointment> queue = new PageImpl<>(List.of(requiringReschedule), PAGE, 1);

    Invoice invoice =
        new Invoice(
            1,
            10,
            Instant.now(),
            BigDecimal.ZERO.setScale(2),
            new InvoiceStatus(InvoiceState.UNPAID.name()),
            List.of());

    when(appointmentRepository.findByStatus_StatusName(
            AppointmentState.RESCHEDULE_REQUIRED.name(), PAGE))
        .thenReturn(queue);

    when(invoiceRepository.findByAppointmentIdIn(List.of(10))).thenReturn(List.of(invoice));

    Page<AppointmentResponse> result = service.listRequiringReschedule(PAGE);

    assertThat(result.getTotalElements()).isEqualTo(1);
    assertThat(result.getContent()).hasSize(1);

    AppointmentResponse response = result.getContent().get(0);

    assertThat(response.appointmentId()).isEqualTo(10);
    assertThat(response.patientId()).isEqualTo(1);
    assertThat(response.doctorId()).isEqualTo(2);
    assertThat(response.status()).isEqualTo(AppointmentState.RESCHEDULE_REQUIRED);
    assertThat(response.invoiceStatus()).isEqualTo(InvoiceState.UNPAID);

    verify(appointmentRepository)
        .findByStatus_StatusName(AppointmentState.RESCHEDULE_REQUIRED.name(), PAGE);

    verify(invoiceRepository).findByAppointmentIdIn(List.of(10));
  }

  @Test
  void listRequiringReschedule_whenQueueIsEmpty_returnsEmptyPage() {
    when(appointmentRepository.findByStatus_StatusName(
            AppointmentState.RESCHEDULE_REQUIRED.name(), PAGE))
        .thenReturn(Page.empty());

    Page<AppointmentResponse> result = service.listRequiringReschedule(PAGE);

    assertThat(result.getContent()).isEmpty();
    assertThat(result.getTotalElements()).isZero();
  }

  @Test
  void listRescheduleHistory_returnsOriginalReplacementAndStaffDetails() {
    Appointment original = appointment(AppointmentState.RESCHEDULE_REQUIRED, NEXT_MONDAY, "09:00");

    Instant rescheduledAt = Instant.parse("2026-12-16T08:00:00Z");
    original.linkReplacement(11, STAFF_ID, rescheduledAt);

    Appointment replacement = appointment(AppointmentState.BOOKED, NEXT_MONDAY, "10:00");

    ReflectionTestUtils.setField(replacement, "id", 11);

    when(appointmentRepository
            .findByRescheduledToAppointmentIdIsNotNullAndRescheduledByStaffIdIsNotNullAndRescheduledAtIsNotNull(
                PAGE))
        .thenReturn(new PageImpl<>(List.of(original), PAGE, 1));

    when(appointmentRepository.findById(11)).thenReturn(Optional.of(replacement));

    when(staffRepository.findById(STAFF_ID)).thenReturn(Optional.of(staff));

    when(staff.getId()).thenReturn(STAFF_ID);
    when(staff.getFirstName()).thenReturn("Reception");
    when(staff.getLastName()).thenReturn("User");

    Page<AppointmentRescheduleHistoryResponse> result = service.listRescheduleHistory(PAGE);

    assertThat(result.getTotalElements()).isEqualTo(1);

    AppointmentRescheduleHistoryResponse response = result.getContent().get(0);

    assertThat(response.originalAppointmentId()).isEqualTo(10);
    assertThat(response.replacementAppointmentId()).isEqualTo(11);
    assertThat(response.patientId()).isEqualTo(1);
    assertThat(response.originalDoctorId()).isEqualTo(2);
    assertThat(response.replacementDoctorId()).isEqualTo(2);
    assertThat(response.rescheduledByStaffId()).isEqualTo(STAFF_ID);
    assertThat(response.rescheduledByStaffName()).isEqualTo("Reception User");
    assertThat(response.rescheduledAt()).isEqualTo(rescheduledAt);

    verify(appointmentRepository).findById(11);
    verify(staffRepository).findById(STAFF_ID);
  }

  @Test
  void listRescheduleHistory_whenHistoryIsEmpty_returnsEmptyPage() {
    when(appointmentRepository
            .findByRescheduledToAppointmentIdIsNotNullAndRescheduledByStaffIdIsNotNullAndRescheduledAtIsNotNull(
                PAGE))
        .thenReturn(Page.empty());

    Page<AppointmentRescheduleHistoryResponse> result = service.listRescheduleHistory(PAGE);

    assertThat(result.getContent()).isEmpty();
    assertThat(result.getTotalElements()).isZero();

    verify(appointmentRepository, never()).findById(any());
    verify(staffRepository, never()).findById(any());
  }
}
