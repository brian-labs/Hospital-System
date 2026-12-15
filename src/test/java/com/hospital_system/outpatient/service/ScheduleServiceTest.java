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
import com.hospital_system.hr.service.DoctorService;
import com.hospital_system.outpatient.dto.ScheduleRequest;
import com.hospital_system.outpatient.dto.ScheduleResponse;
import com.hospital_system.outpatient.entity.DoctorSchedule;
import com.hospital_system.outpatient.entity.ScheduleDay;
import com.hospital_system.outpatient.entity.ScheduleStatus;
import com.hospital_system.outpatient.repository.DoctorScheduleRepository;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ScheduleServiceTest {

  @Mock DoctorScheduleRepository scheduleRepository;
  @Mock DoctorService doctorService;
  @Mock AppointmentReschedulingService reschedulingService;
  private ScheduleService service;

  @BeforeEach
  void setUp() {
    service = new ScheduleService(scheduleRepository, doctorService, reschedulingService);
  }

  private static DoctorSchedule slot(ScheduleDay day, String start, String end) {
    return new DoctorSchedule(1, day, LocalTime.parse(start), LocalTime.parse(end));
  }

  private static ScheduleRequest request(ScheduleDay day, String start, String end) {
    return new ScheduleRequest(day, LocalTime.parse(start), LocalTime.parse(end));
  }

  @Test
  void add_endNotAfterStart_isRejected() {
    assertThatThrownBy(() -> service.add(1, request(ScheduleDay.MONDAY, "12:00", "08:00")))
        .isInstanceOf(BusinessRuleException.class);

    verify(scheduleRepository, never()).save(any(DoctorSchedule.class));
  }

  @Test
  void add_overlappingSlot_throwsConflict() {
    when(scheduleRepository.findByDoctorIdAndScheduleDay(1, ScheduleDay.MONDAY))
        .thenReturn(List.of(slot(ScheduleDay.MONDAY, "08:00", "12:00")));

    assertThatThrownBy(() -> service.add(1, request(ScheduleDay.MONDAY, "11:00", "14:00")))
        .isInstanceOf(ConflictException.class);

    verify(scheduleRepository, never()).save(any(DoctorSchedule.class));
  }

  @Test
  void add_slotTouchingAnotherSlot_isAllowed() {
    when(scheduleRepository.findByDoctorIdAndScheduleDay(1, ScheduleDay.MONDAY))
        .thenReturn(List.of(slot(ScheduleDay.MONDAY, "08:00", "12:00")));
    when(scheduleRepository.save(any(DoctorSchedule.class))).thenAnswer(inv -> inv.getArgument(0));

    ScheduleResponse response = service.add(1, request(ScheduleDay.MONDAY, "12:00", "16:00"));

    assertThat(response.startTime()).isEqualTo(LocalTime.of(12, 0));
    assertThat(response.status().name()).isEqualTo("AVAILABLE");
  }

  @Test
  void list_returnsSlotsInWeekOrder() {
    when(scheduleRepository.findByDoctorId(1))
        .thenReturn(
            List.of(
                slot(ScheduleDay.FRIDAY, "09:00", "12:00"),
                slot(ScheduleDay.MONDAY, "14:00", "17:00"),
                slot(ScheduleDay.MONDAY, "08:00", "12:00")));

    List<ScheduleResponse> result = service.list(1);

    assertThat(result)
        .extracting(r -> r.scheduleDay() + " " + r.startTime())
        .containsExactly("MONDAY 08:00", "MONDAY 14:00", "FRIDAY 09:00");
  }

  @Test
  void delete_unknownSchedule_throwsNotFound() {
    when(scheduleRepository.findById(77)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> service.delete(77)).isInstanceOf(NotFoundException.class);
  }

  @Test
  void delete_existingSchedule_marksItUnavailable() {
    DoctorSchedule schedule = slot(ScheduleDay.MONDAY, "09:00", "12:00");

    when(scheduleRepository.findById(1)).thenReturn(Optional.of(schedule));

    service.delete(1);

    assertThat(schedule.getStatus()).isEqualTo(ScheduleStatus.UNAVAILABLE);

    verify(scheduleRepository, never()).delete(any(DoctorSchedule.class));
  }

  @Test
  void add_overlappingUnavailableSlot_isAllowed() {
    DoctorSchedule unavailable = slot(ScheduleDay.MONDAY, "08:00", "12:00");

    unavailable.changeStatus(ScheduleStatus.UNAVAILABLE);

    when(scheduleRepository.findByDoctorIdAndScheduleDay(1, ScheduleDay.MONDAY))
        .thenReturn(List.of(unavailable));

    when(scheduleRepository.save(any(DoctorSchedule.class))).thenAnswer(inv -> inv.getArgument(0));

    ScheduleResponse response = service.add(1, request(ScheduleDay.MONDAY, "09:00", "13:00"));

    assertThat(response.status()).isEqualTo(ScheduleStatus.AVAILABLE);
  }

  @Test
  void changeStatus_reactivatingOverlappingSlot_throwsConflict() {
    DoctorSchedule existing = slot(ScheduleDay.MONDAY, "08:00", "12:00");

    DoctorSchedule unavailable = slot(ScheduleDay.MONDAY, "10:00", "14:00");

    unavailable.changeStatus(ScheduleStatus.UNAVAILABLE);

    when(scheduleRepository.findById(2)).thenReturn(Optional.of(unavailable));

    when(scheduleRepository.findByDoctorIdAndScheduleDay(1, ScheduleDay.MONDAY))
        .thenReturn(List.of(existing, unavailable));

    assertThatThrownBy(() -> service.changeStatus(2, ScheduleStatus.AVAILABLE))
        .isInstanceOf(ConflictException.class);

    assertThat(unavailable.getStatus()).isEqualTo(ScheduleStatus.UNAVAILABLE);
  }

  @Test
  void changeStatus_reactivatingNonOverlappingSlot_succeeds() {
    DoctorSchedule existing = slot(ScheduleDay.MONDAY, "08:00", "12:00");

    DoctorSchedule unavailable = slot(ScheduleDay.MONDAY, "13:00", "17:00");

    unavailable.changeStatus(ScheduleStatus.UNAVAILABLE);

    when(scheduleRepository.findById(2)).thenReturn(Optional.of(unavailable));

    when(scheduleRepository.findByDoctorIdAndScheduleDay(1, ScheduleDay.MONDAY))
        .thenReturn(List.of(existing, unavailable));

    ScheduleResponse response = service.changeStatus(2, ScheduleStatus.AVAILABLE);

    assertThat(response.status()).isEqualTo(ScheduleStatus.AVAILABLE);
  }
}
