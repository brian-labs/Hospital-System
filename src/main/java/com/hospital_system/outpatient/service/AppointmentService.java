package com.hospital_system.outpatient.service;

import com.hospital_system.common.exception.BusinessRuleException;
import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.finance.entity.Invoice;
import com.hospital_system.finance.repository.InvoiceRepository;
import com.hospital_system.hr.entity.Staff;
import com.hospital_system.hr.repository.StaffRepository;
import com.hospital_system.hr.service.DoctorService;
import com.hospital_system.outpatient.dto.AppointmentRescheduleHistoryResponse;
import com.hospital_system.outpatient.dto.AppointmentRescheduleResponse;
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
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AppointmentService {

  private final AppointmentRepository appointmentRepository;
  private final AppointmentStatusRepository statusRepository;
  private final PatientService patientService;
  private final DoctorService doctorService;
  private final ScheduleService scheduleService;
  private final Clock clock;
  private final InvoiceRepository invoiceRepository;
  private final DoctorUnavailabilityRepository unavailabilityRepository;
  private final StaffRepository staffRepository;

  public AppointmentService(
      AppointmentRepository appointmentRepository,
      StaffRepository staffRepository,
      AppointmentStatusRepository statusRepository,
      PatientService patientService,
      DoctorService doctorService,
      ScheduleService scheduleService,
      Clock clock,
      InvoiceRepository invoiceRepository,
      DoctorUnavailabilityRepository unavailabilityRepository) {

    this.appointmentRepository = appointmentRepository;
    this.staffRepository = staffRepository;
    this.statusRepository = statusRepository;
    this.patientService = patientService;
    this.doctorService = doctorService;
    this.scheduleService = scheduleService;
    this.clock = clock;
    this.invoiceRepository = invoiceRepository;
    this.unavailabilityRepository = unavailabilityRepository;
  }

  @Transactional
  public AppointmentResponse book(BookAppointmentRequest request) {

    validateAppointmentSlot(
        request.patientId(),
        request.doctorId(),
        request.appointmentDate(),
        request.appointmentTime());

    patientService.get(request.patientId());

    Appointment saved =
        appointmentRepository.save(
            new Appointment(
                request.patientId(),
                request.doctorId(),
                statusOf(AppointmentState.BOOKED),
                request.appointmentDate(),
                request.appointmentTime()));

    return AppointmentResponse.from(saved, null);
  }

  @Transactional
  public AppointmentRescheduleResponse reschedule(
      Integer appointmentId, Integer staffId, RescheduleAppointmentRequest request) {

    Appointment original =
        appointmentRepository
            .findByIdForUpdate(appointmentId)
            .orElseThrow(() -> new NotFoundException("Appointment", appointmentId));

    if (original.getState() != AppointmentState.RESCHEDULE_REQUIRED) {
      throw new BusinessRuleException(
          "Only appointments requiring rescheduling can be rescheduled");
    }

    if (original.getRescheduledToAppointmentId() != null) {
      throw new BusinessRuleException("This appointment has already been rescheduled");
    }

    Integer patientId = original.getPatientId();
    Integer doctorId = request.doctorId();
    LocalDate date = request.appointmentDate();
    LocalTime time = request.appointmentTime();

    validateAppointmentSlot(patientId, doctorId, date, time);

    Appointment replacement =
        appointmentRepository.save(
            new Appointment(patientId, doctorId, statusOf(AppointmentState.BOOKED), date, time));

    original.linkReplacement(replacement.getId(), staffId, clock.instant());
    original.changeStatus(statusOf(AppointmentState.CANCELLED));

    return new AppointmentRescheduleResponse(
        original.getId(), replacement.getId(), AppointmentResponse.from(replacement, null));
  }

  private void validateAppointmentSlot(
      Integer patientId, Integer doctorId, LocalDate date, LocalTime time) {

    if (!LocalDateTime.of(date, time).isAfter(LocalDateTime.now(clock))) {
      throw new BusinessRuleException("Appointments must be booked for a future time");
    }

    if (time.getMinute() % 30 != 0 || time.getSecond() != 0 || time.getNano() != 0) {
      throw new BusinessRuleException("Appointments start on the hour or the half hour");
    }

    doctorService.get(doctorId);

    if (!scheduleService.isAvailable(doctorId, date.getDayOfWeek(), time)) {
      throw new BusinessRuleException("The doctor has no available slot at this time");
    }

    boolean blocked =
        unavailabilityRepository.findByDoctorIdAndUnavailableDate(doctorId, date).stream()
            .anyMatch(item -> item.blocks(time));

    if (blocked) {
      throw new BusinessRuleException("The doctor is unavailable at the selected date and time");
    }

    if (appointmentRepository.existsByDoctorIdAndAppointmentDateAndAppointmentTimeAndActiveTrue(
        doctorId, date, time)) {
      throw new ConflictException("The doctor already has an appointment at this time");
    }

    if (appointmentRepository.existsByPatientIdAndAppointmentDateAndAppointmentTimeAndActiveTrue(
        patientId, date, time)) {
      throw new ConflictException("The patient already has an appointment at this time");
    }
  }

  @Transactional(readOnly = true)
  public AppointmentResponse get(Integer id) {
    Appointment appointment = find(id);
    return AppointmentResponse.from(appointment, findInvoice(id));
  }

  @Transactional(readOnly = true)
  public Page<AppointmentResponse> list(
      Integer doctorId, Integer patientId, LocalDate date, Pageable pageable) {

    Page<Appointment> page;

    if (doctorId != null && patientId != null && date != null) {
      page =
          appointmentRepository.findByDoctorIdAndPatientIdAndAppointmentDate(
              doctorId, patientId, date, pageable);
    } else if (doctorId != null && patientId != null) {
      page = appointmentRepository.findByDoctorIdAndPatientId(doctorId, patientId, pageable);
    } else if (doctorId != null && date != null) {
      page = appointmentRepository.findByDoctorIdAndAppointmentDate(doctorId, date, pageable);
    } else if (patientId != null && date != null) {
      page = appointmentRepository.findByPatientIdAndAppointmentDate(patientId, date, pageable);
    } else if (doctorId != null) {
      page = appointmentRepository.findByDoctorId(doctorId, pageable);
    } else if (patientId != null) {
      page = appointmentRepository.findByPatientId(patientId, pageable);
    } else if (date != null) {
      page = appointmentRepository.findByAppointmentDate(date, pageable);
    } else {
      page = appointmentRepository.findAll(pageable);
    }

    List<Integer> appointmentIds = page.getContent().stream().map(Appointment::getId).toList();

    Map<Integer, Invoice> invoicesByAppointment =
        appointmentIds.isEmpty()
            ? Map.of()
            : invoiceRepository.findByAppointmentIdIn(appointmentIds).stream()
                .collect(Collectors.toMap(Invoice::getAppointmentId, Function.identity()));

    return page.map(appointment ->
        AppointmentResponse.from(appointment, invoicesByAppointment.get(appointment.getId())));
  }

  @Transactional
  public AppointmentResponse changeStatus(Integer id, AppointmentState target) {

    Appointment appointment = find(id);
    AppointmentState current = appointment.getState();

    if (!current.canMoveTo(target)) {
      throw new BusinessRuleException(
          "An appointment that is " + current + " cannot become " + target);
    }

    LocalDateTime now = LocalDateTime.now(clock);

    LocalDateTime when =
        LocalDateTime.of(appointment.getAppointmentDate(), appointment.getAppointmentTime());

    if (target == AppointmentState.CHECKED_IN
        && !appointment.getAppointmentDate().equals(now.toLocalDate())) {
      throw new BusinessRuleException("Check-in is only allowed on the appointment day");
    }

    if (target == AppointmentState.NO_SHOW && when.isAfter(now)) {
      throw new BusinessRuleException("An appointment cannot be a no-show before its time");
    }

    appointment.changeStatus(statusOf(target));

    return AppointmentResponse.from(appointment, findInvoice(id));
  }

  private Invoice findInvoice(Integer appointmentId) {
    return invoiceRepository.findByAppointmentIdIn(List.of(appointmentId)).stream()
        .findFirst()
        .orElse(null);
  }

  private Appointment find(Integer id) {
    return appointmentRepository
        .findById(id)
        .orElseThrow(() -> new NotFoundException("Appointment", id));
  }

  private AppointmentStatus statusOf(AppointmentState state) {
    return statusRepository
        .findByStatusName(state.name())
        .orElseThrow(() -> new NotFoundException("AppointmentStatus", state.name()));
  }

  @Transactional(readOnly = true)
  public Page<AppointmentResponse> listRequiringReschedule(Pageable pageable) {
    return appointmentRepository
        .findByStatus_StatusName(AppointmentState.RESCHEDULE_REQUIRED.name(), pageable)
        .map(
            appointment -> AppointmentResponse.from(appointment, findInvoice(appointment.getId())));
  }

  @Transactional(readOnly = true)
  public Page<AppointmentRescheduleHistoryResponse> listRescheduleHistory(Pageable pageable) {

    return appointmentRepository
        .findByRescheduledToAppointmentIdIsNotNullAndRescheduledByStaffIdIsNotNullAndRescheduledAtIsNotNull(
            pageable)
        .map(original -> {
          Appointment replacement =
              appointmentRepository
                  .findById(original.getRescheduledToAppointmentId())
                  .orElseThrow(() ->
                      new NotFoundException(
                          "Replacement appointment", original.getRescheduledToAppointmentId()));

          Staff staff =
              staffRepository
                  .findById(original.getRescheduledByStaffId())
                  .orElseThrow(
                      () -> new NotFoundException("Staff", original.getRescheduledByStaffId()));

          return new AppointmentRescheduleHistoryResponse(
              original.getId(),
              replacement.getId(),
              original.getPatientId(),
              original.getDoctorId(),
              original.getAppointmentDate(),
              original.getAppointmentTime(),
              replacement.getDoctorId(),
              replacement.getAppointmentDate(),
              replacement.getAppointmentTime(),
              staff.getId(),
              staff.getFirstName() + " " + staff.getLastName(),
              original.getRescheduledAt());
        });
  }
}
