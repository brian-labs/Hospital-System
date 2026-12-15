package com.hospital_system.outpatient.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.hospital_system.outpatient.entity.Appointment;
import com.hospital_system.outpatient.entity.AppointmentStatus;
import com.hospital_system.outpatient.entity.DoctorSchedule;
import com.hospital_system.outpatient.entity.DoctorUnavailability;
import com.hospital_system.outpatient.entity.ScheduleDay;
import com.hospital_system.outpatient.repository.AppointmentRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class AffectedAppointmentServiceTest {

  @Mock AppointmentRepository appointmentRepository;

  private AffectedAppointmentService service;

  private final LocalDate today = LocalDate.of(2026, 12, 15);

  @BeforeEach
  void setUp() {
    Clock clock = Clock.fixed(Instant.parse("2026-12-15T08:00:00Z"), ZoneOffset.UTC);

    service = new AffectedAppointmentService(appointmentRepository, clock);
  }

  private Appointment appointment(LocalDate date, String time) {
    return new Appointment(10, 1, new AppointmentStatus("BOOKED"), date, LocalTime.parse(time));
  }

  @Test
  void findAffectedByUnavailability_returnsOnlyAppointmentsInsideBlock() {
    Appointment morning = appointment(today.plusDays(1), "09:00");
    Appointment affected = appointment(today.plusDays(1), "10:30");
    Appointment afterBlock = appointment(today.plusDays(1), "12:00");

    when(appointmentRepository.findByDoctorIdAndAppointmentDateGreaterThanEqualAndActiveTrue(
            1, today))
        .thenReturn(List.of(morning, affected, afterBlock));

    DoctorUnavailability unavailability =
        new DoctorUnavailability(
            1, today.plusDays(1), LocalTime.of(10, 0), LocalTime.of(12, 0), "Doctor unavailable");

    List<Appointment> result = service.findAffectedByUnavailability(unavailability);

    assertThat(result).containsExactly(affected);
  }

  @Test
  void findAffectedByUnavailability_fullDayBlockReturnsAllAppointmentsThatDate() {
    Appointment first = appointment(today.plusDays(1), "09:00");
    Appointment second = appointment(today.plusDays(1), "14:00");

    when(appointmentRepository.findByDoctorIdAndAppointmentDateGreaterThanEqualAndActiveTrue(
            1, today))
        .thenReturn(List.of(first, second));

    DoctorUnavailability unavailability =
        new DoctorUnavailability(1, today.plusDays(1), null, null, "Full-day leave");

    List<Appointment> result = service.findAffectedByUnavailability(unavailability);

    assertThat(result).containsExactly(first, second);
  }

  @Test
  void findAffectedBySchedule_returnsAppointmentsOnMatchingWeekdayAndTime() {
    // December 21, 2026 is a Monday.
    LocalDate monday = LocalDate.of(2026, 12, 21);

    Appointment affected = appointment(monday, "10:00");
    Appointment outsideHours = appointment(monday, "13:00");
    Appointment differentDay = appointment(monday.plusDays(1), "10:00");

    when(appointmentRepository.findByDoctorIdAndAppointmentDateGreaterThanEqualAndActiveTrue(
            1, today))
        .thenReturn(List.of(affected, outsideHours, differentDay));

    DoctorSchedule schedule =
        new DoctorSchedule(1, ScheduleDay.MONDAY, LocalTime.of(9, 0), LocalTime.of(12, 0));

    List<Appointment> result = service.findAffectedBySchedule(schedule);

    assertThat(result).containsExactly(affected);
  }
}
