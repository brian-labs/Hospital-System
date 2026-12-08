package com.hospital_system.outpatient.entity;

import java.time.DayOfWeek;

public enum ScheduleDay {
  MONDAY,
  TUESDAY,
  WEDNESDAY,
  THURSDAY,
  FRIDAY,
  SATURDAY,
  SUNDAY;

  public DayOfWeek toDayOfWeek() {
    return DayOfWeek.valueOf(name());
  }

  public static ScheduleDay from(DayOfWeek day) {
    return valueOf(day.name());
  }
}
