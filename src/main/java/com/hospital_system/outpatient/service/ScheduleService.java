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

  public ScheduleService(DoctorScheduleRepository scheduleRepository, DoctorService doctorService) {
    this.scheduleRepository = scheduleRepository;
    this.doctorService = doctorService;
  }

  @Transactional
  public ScheduleResponse add(Integer doctorId, ScheduleRequest request) {
    if (!request.endTime().isAfter(request.startTime())) {
      throw new BusinessRuleException("End time must be after start time");
    }
    doctorService.get(doctorId); // throws NotFoundException for an unknown doctor

    boolean overlaps =
        scheduleRepository.findByDoctorIdAndScheduleDay(doctorId, request.scheduleDay()).stream()
            .anyMatch(s ->
                request.startTime().isBefore(s.getEndTime())
                    && s.getStartTime().isBefore(request.endTime()));
    if (overlaps) {
      throw new ConflictException("This slot overlaps another slot for the same doctor and day");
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
    schedule.changeStatus(status);
    return ScheduleResponse.from(schedule);
  }

  @Transactional
  public void delete(Integer scheduleId) {
    DoctorSchedule schedule = find(scheduleId);
    schedule.changeStatus(ScheduleStatus.UNAVAILABLE);
  }

  @Transactional(readOnly = true)
  public boolean isAvailable(Integer doctorId, DayOfWeek day, LocalTime time) {
    return scheduleRepository.findByDoctorIdAndScheduleDay(doctorId, ScheduleDay.from(day)).stream()
        .anyMatch(s ->
            s.getStatus() == ScheduleStatus.AVAILABLE
                && !time.isBefore(s.getStartTime())
                && time.isBefore(s.getEndTime()));
  }

  private DoctorSchedule find(Integer id) {
    return scheduleRepository.findById(id).orElseThrow(() -> new NotFoundException("Schedule", id));
  }
}
