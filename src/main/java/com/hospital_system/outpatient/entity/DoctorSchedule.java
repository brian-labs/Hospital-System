package com.hospital_system.outpatient.entity;

import com.hospital_system.common.domain.BaseEntity;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.LocalTime;

@Entity
@Table(name = "DoctorSchedule")
@AttributeOverride(name = "id", column = @Column(name = "Doctorscheduleid"))
public class DoctorSchedule extends BaseEntity {

  // plain id: the doctor belongs to the hr module
  @Column(name = "Doctorid", nullable = false, updatable = false)
  private Integer doctorId;

  @Enumerated(EnumType.STRING)
  @Column(name = "ScheduleDay", nullable = false, length = 15)
  private ScheduleDay scheduleDay;

  @Column(name = "StartTime", nullable = false)
  private LocalTime startTime;

  @Column(name = "EndTime", nullable = false)
  private LocalTime endTime;

  @Enumerated(EnumType.STRING)
  @Column(name = "Status", nullable = false, length = 20)
  private ScheduleStatus status;

  protected DoctorSchedule() {}

  public DoctorSchedule(
      Integer doctorId, ScheduleDay scheduleDay, LocalTime startTime, LocalTime endTime) {
    this.doctorId = doctorId;
    this.scheduleDay = scheduleDay;
    this.startTime = startTime;
    this.endTime = endTime;
    this.status = ScheduleStatus.AVAILABLE;
  }

  public Integer getDoctorId() {
    return doctorId;
  }

  public ScheduleDay getScheduleDay() {
    return scheduleDay;
  }

  public LocalTime getStartTime() {
    return startTime;
  }

  public LocalTime getEndTime() {
    return endTime;
  }

  public ScheduleStatus getStatus() {
    return status;
  }

  public void changeStatus(ScheduleStatus status) {
    this.status = status;
  }
}
