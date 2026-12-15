package com.hospital_system.outpatient.service;

import com.hospital_system.outpatient.entity.Appointment;
import com.hospital_system.outpatient.entity.AppointmentState;
import com.hospital_system.outpatient.entity.AppointmentStatus;
import com.hospital_system.outpatient.entity.DoctorSchedule;
import com.hospital_system.outpatient.entity.DoctorUnavailability;
import com.hospital_system.outpatient.repository.AppointmentRepository;
import com.hospital_system.outpatient.repository.AppointmentStatusRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AppointmentReschedulingService {

  private final AffectedAppointmentService affectedAppointmentService;
  private final AppointmentRepository appointmentRepository;
  private final AppointmentStatusRepository statusRepository;

  public AppointmentReschedulingService(
      AffectedAppointmentService affectedAppointmentService,
      AppointmentRepository appointmentRepository,
      AppointmentStatusRepository statusRepository) {
    this.affectedAppointmentService = affectedAppointmentService;
    this.appointmentRepository = appointmentRepository;
    this.statusRepository = statusRepository;
  }

  @Transactional
  public int markAffectedByUnavailability(DoctorUnavailability unavailability) {
    List<Appointment> affected =
        affectedAppointmentService.findAffectedByUnavailability(unavailability);

    return markForRescheduling(affected);
  }

  @Transactional
  public int markAffectedBySchedule(DoctorSchedule schedule) {
    List<Appointment> affected = affectedAppointmentService.findAffectedBySchedule(schedule);

    return markForRescheduling(affected);
  }

  private int markForRescheduling(List<Appointment> appointments) {

    if (appointments.isEmpty()) {
      return 0;
    }

    AppointmentStatus status =
        statusRepository
            .findByStatusName(AppointmentState.RESCHEDULE_REQUIRED.name())
            .orElseThrow(() ->
                new IllegalStateException(
                    "RESCHEDULE_REQUIRED appointment status has not been configured"));

    appointments.forEach(appointment -> appointment.changeStatus(status));

    appointmentRepository.saveAll(appointments);

    return appointments.size();
  }
}
