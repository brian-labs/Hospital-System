package com.hospital_system.outpatient.service;

import com.hospital_system.common.exception.BusinessRuleException;
import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.hr.service.DoctorService;
import com.hospital_system.outpatient.dto.AppointmentResponse;
import com.hospital_system.outpatient.dto.BookAppointmentRequest;
import com.hospital_system.outpatient.entity.Appointment;
import com.hospital_system.outpatient.entity.AppointmentState;
import com.hospital_system.outpatient.entity.AppointmentStatus;
import com.hospital_system.outpatient.repository.AppointmentRepository;
import com.hospital_system.outpatient.repository.AppointmentStatusRepository;
import com.hospital_system.patient.service.PatientService;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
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

  public AppointmentService(
      AppointmentRepository appointmentRepository,
      AppointmentStatusRepository statusRepository,
      PatientService patientService,
      DoctorService doctorService,
      ScheduleService scheduleService,
      Clock clock) {
    this.appointmentRepository = appointmentRepository;
    this.statusRepository = statusRepository;
    this.patientService = patientService;
    this.doctorService = doctorService;
    this.scheduleService = scheduleService;
    this.clock = clock;
  }

  @Transactional
  public AppointmentResponse book(BookAppointmentRequest request) {
    LocalDate date = request.appointmentDate();
    LocalTime time = request.appointmentTime();

    if (!LocalDateTime.of(date, time).isAfter(LocalDateTime.now(clock))) {
      throw new BusinessRuleException("Appointments must be booked for a future time");
    }
    if (time.getMinute() % 30 != 0 || time.getSecond() != 0 || time.getNano() != 0) {
      throw new BusinessRuleException("Appointments start on the hour or the half hour");
    }

    patientService.get(request.patientId());
    doctorService.get(request.doctorId());

    if (!scheduleService.isAvailable(request.doctorId(), date.getDayOfWeek(), time)) {
      throw new BusinessRuleException("The doctor has no available slot at this time");
    }
    if (appointmentRepository.existsByDoctorIdAndAppointmentDateAndAppointmentTimeAndActiveTrue(
        request.doctorId(), date, time)) {
      throw new ConflictException("The doctor already has an appointment at this time");
    }
    if (appointmentRepository.existsByPatientIdAndAppointmentDateAndAppointmentTimeAndActiveTrue(
        request.patientId(), date, time)) {
      throw new ConflictException("The patient already has an appointment at this time");
    }

    Appointment saved =
        appointmentRepository.save(
            new Appointment(
                request.patientId(),
                request.doctorId(),
                statusOf(AppointmentState.BOOKED),
                date,
                time));
    return AppointmentResponse.from(saved);
  }

  @Transactional(readOnly = true)
  public AppointmentResponse get(Integer id) {
    return AppointmentResponse.from(find(id));
  }

  @Transactional(readOnly = true)
  public Page<AppointmentResponse> list(
      Integer doctorId, Integer patientId, LocalDate date, Pageable pageable) {
    // every filter that is given must apply, in any combination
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
    return page.map(AppointmentResponse::from);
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
    return AppointmentResponse.from(appointment);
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
}
