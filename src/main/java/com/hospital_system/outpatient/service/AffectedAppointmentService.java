package com.hospital_system.outpatient.service;

import com.hospital_system.outpatient.entity.Appointment;
import com.hospital_system.outpatient.entity.AppointmentState;
import com.hospital_system.outpatient.entity.DoctorSchedule;
import com.hospital_system.outpatient.entity.DoctorUnavailability;
import com.hospital_system.outpatient.entity.ScheduleDay;
import com.hospital_system.outpatient.repository.AppointmentRepository;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AffectedAppointmentService {

  private final AppointmentRepository appointmentRepository;
  private final Clock clock;

  public AffectedAppointmentService(AppointmentRepository appointmentRepository, Clock clock) {
    this.appointmentRepository = appointmentRepository;
    this.clock = clock;
  }

  @Transactional(readOnly = true)
  public List<Appointment> findAffectedByUnavailability(DoctorUnavailability unavailability) {

    return findFutureBookedAppointments(unavailability.getDoctorId()).stream()
        .filter(appointment ->
            appointment.getAppointmentDate().equals(unavailability.getUnavailableDate()))
        .filter(appointment -> unavailability.blocks(appointment.getAppointmentTime()))
        .toList();
  }

  @Transactional(readOnly = true)
  public List<Appointment> findAffectedBySchedule(DoctorSchedule schedule) {

    ScheduleDay affectedDay = schedule.getScheduleDay();

    return findFutureBookedAppointments(schedule.getDoctorId()).stream()
        .filter(appointment ->
            ScheduleDay.from(appointment.getAppointmentDate().getDayOfWeek()) == affectedDay)
        .filter(appointment -> {
          var time = appointment.getAppointmentTime();

          return !time.isBefore(schedule.getStartTime()) && time.isBefore(schedule.getEndTime());
        })
        .toList();
  }

  private List<Appointment> findFutureBookedAppointments(Integer doctorId) {

    LocalDateTime now = LocalDateTime.now(clock);

    return appointmentRepository
        .findByDoctorIdAndAppointmentDateGreaterThanEqualAndActiveTrue(doctorId, now.toLocalDate())
        .stream()
        .filter(appointment -> appointment.getState() == AppointmentState.BOOKED)
        .filter(appointment ->
            appointment.getAppointmentDate().atTime(appointment.getAppointmentTime()).isAfter(now))
        .toList();
  }
}
