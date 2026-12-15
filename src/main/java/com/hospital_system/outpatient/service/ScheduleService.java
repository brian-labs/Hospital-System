package com.hospital_system.outpatient.service;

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
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ScheduleService {

  private final DoctorScheduleRepository scheduleRepository;
  private final DoctorService doctorService;
  private final AppointmentReschedulingService reschedulingService;

  public ScheduleService(
      DoctorScheduleRepository scheduleRepository,
      DoctorService doctorService,
      AppointmentReschedulingService reschedulingService) {
    this.scheduleRepository = scheduleRepository;
    this.doctorService = doctorService;
    this.reschedulingService = reschedulingService;
  }

  @Transactional
  public ScheduleResponse add(Integer doctorId, ScheduleRequest request) {
    validateTimeRange(request.startTime(), request.endTime());
    doctorService.get(doctorId);

    if (hasOverlap(doctorId, request.scheduleDay(), request.startTime(), request.endTime(), null)) {
      throw new ConflictException(
          "This slot overlaps another available slot for the same doctor and day");
    }

    DoctorSchedule saved =
        scheduleRepository.save(
            new DoctorSchedule(
                doctorId, request.scheduleDay(), request.startTime(), request.endTime()));

    return ScheduleResponse.from(saved);
  }

  @Transactional(readOnly = true)
  public List<ScheduleResponse> list(Integer doctorId) {
    doctorService.get(doctorId);

    return scheduleRepository.findByDoctorId(doctorId).stream()
        .sorted(
            Comparator.comparing(DoctorSchedule::getScheduleDay)
                .thenComparing(DoctorSchedule::getStartTime))
        .map(ScheduleResponse::from)
        .toList();
  }

  @Transactional
  public ScheduleResponse changeStatus(Integer scheduleId, ScheduleStatus status) {

    DoctorSchedule schedule = find(scheduleId);

    if (status == ScheduleStatus.AVAILABLE
        && hasOverlap(
            schedule.getDoctorId(),
            schedule.getScheduleDay(),
            schedule.getStartTime(),
            schedule.getEndTime(),
            schedule)) {
      throw new ConflictException(
          "Cannot reactivate this slot because it overlaps another available slot");
    }

    boolean becomingUnavailable =
        schedule.getStatus() == ScheduleStatus.AVAILABLE && status != ScheduleStatus.AVAILABLE;

    schedule.changeStatus(status);

    if (becomingUnavailable) {
      reschedulingService.markAffectedBySchedule(schedule);
    }

    return ScheduleResponse.from(schedule);
  }

  @Transactional
  public void delete(Integer scheduleId) {

    DoctorSchedule schedule = find(scheduleId);

    if (schedule.getStatus() == ScheduleStatus.AVAILABLE) {
      schedule.changeStatus(ScheduleStatus.UNAVAILABLE);
      reschedulingService.markAffectedBySchedule(schedule);
    }
  }

  @Transactional(readOnly = true)
  public boolean isAvailable(Integer doctorId, DayOfWeek day, LocalTime time) {

    return scheduleRepository.findByDoctorIdAndScheduleDay(doctorId, ScheduleDay.from(day)).stream()
        .anyMatch(schedule ->
            schedule.getStatus() == ScheduleStatus.AVAILABLE
                && !time.isBefore(schedule.getStartTime())
                && time.isBefore(schedule.getEndTime()));
  }

  private boolean hasOverlap(
      Integer doctorId,
      ScheduleDay day,
      LocalTime startTime,
      LocalTime endTime,
      DoctorSchedule excludedSchedule) {

    return scheduleRepository.findByDoctorIdAndScheduleDay(doctorId, day).stream()
        .filter(schedule -> schedule.getStatus() == ScheduleStatus.AVAILABLE)
        .filter(schedule -> schedule != excludedSchedule)
        .anyMatch(schedule ->
            startTime.isBefore(schedule.getEndTime()) && schedule.getStartTime().isBefore(endTime));
  }

  private void validateTimeRange(LocalTime startTime, LocalTime endTime) {

    if (!endTime.isAfter(startTime)) {
      throw new BusinessRuleException("End time must be after start time");
    }
  }

  private DoctorSchedule find(Integer id) {
    return scheduleRepository.findById(id).orElseThrow(() -> new NotFoundException("Schedule", id));
  }
}
