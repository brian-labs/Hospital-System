package com.hospital_system.outpatient.dto;

import com.hospital_system.outpatient.entity.DoctorSchedule;
import com.hospital_system.outpatient.entity.ScheduleDay;
import com.hospital_system.outpatient.entity.ScheduleStatus;
import java.time.LocalTime;

public record ScheduleResponse(
    Integer scheduleId,
    Integer doctorId,
    ScheduleDay scheduleDay,
    LocalTime startTime,
    LocalTime endTime,
    ScheduleStatus status) {

  public static ScheduleResponse from(DoctorSchedule s) {
    return new ScheduleResponse(
        s.getId(),
        s.getDoctorId(),
        s.getScheduleDay(),
        s.getStartTime(),
        s.getEndTime(),
        s.getStatus());
  }
}
