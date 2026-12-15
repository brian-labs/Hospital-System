package com.hospital_system.outpatient.entity;

import com.hospital_system.common.domain.BaseEntity;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalTime;

@Entity
@Table(name = "DoctorUnavailability")
@AttributeOverride(name = "id", column = @Column(name = "Doctorunavailabilityid"))
public class DoctorUnavailability extends BaseEntity {

  @Column(name = "Doctorid", nullable = false, updatable = false)
  private Integer doctorId;

  @Column(name = "UnavailableDate", nullable = false, updatable = false)
  private LocalDate unavailableDate;

  @Column(name = "StartTime")
  private LocalTime startTime;

  @Column(name = "EndTime")
  private LocalTime endTime;

  @Column(name = "Reason", length = 255)
  private String reason;

  protected DoctorUnavailability() {}

  public DoctorUnavailability(
      Integer doctorId,
      LocalDate unavailableDate,
      LocalTime startTime,
      LocalTime endTime,
      String reason) {
    this.doctorId = doctorId;
    this.unavailableDate = unavailableDate;
    this.startTime = startTime;
    this.endTime = endTime;
    this.reason = reason;
  }

  public Integer getDoctorId() {
    return doctorId;
  }

  public LocalDate getUnavailableDate() {
    return unavailableDate;
  }

  public LocalTime getStartTime() {
    return startTime;
  }

  public LocalTime getEndTime() {
    return endTime;
  }

  public String getReason() {
    return reason;
  }

  public boolean blocks(LocalTime time) {
    // Both null means the entire date is unavailable.
    if (startTime == null && endTime == null) {
      return true;
    }

    return !time.isBefore(startTime) && time.isBefore(endTime);
  }
}
