package com.hospital_system.outpatient.dto;

import com.hospital_system.outpatient.entity.DoctorUnavailability;
import java.time.LocalDate;
import java.time.LocalTime;

public record DoctorUnavailabilityResponse(
    Integer id,
    Integer doctorId,
    LocalDate unavailableDate,
    LocalTime startTime,
    LocalTime endTime,
    String reason) {

  public static DoctorUnavailabilityResponse from(DoctorUnavailability item) {
    return new DoctorUnavailabilityResponse(
        item.getId(),
        item.getDoctorId(),
        item.getUnavailableDate(),
        item.getStartTime(),
        item.getEndTime(),
        item.getReason());
  }
}
