package com.hospital_system.outpatient.entity;

public enum AppointmentState {
  BOOKED,
  RESCHEDULE_REQUIRED,
  CHECKED_IN,
  COMPLETED,
  CANCELLED,
  NO_SHOW;

  public boolean isActive() {
    return this == BOOKED || this == RESCHEDULE_REQUIRED || this == CHECKED_IN || this == COMPLETED;
  }

  public boolean canMoveTo(AppointmentState next) {
    return switch (this) {
      case BOOKED ->
          next == CHECKED_IN || next == CANCELLED || next == NO_SHOW || next == RESCHEDULE_REQUIRED;

      case RESCHEDULE_REQUIRED -> next == CANCELLED;

      case CHECKED_IN -> next == COMPLETED;

      case COMPLETED, CANCELLED, NO_SHOW -> false;
    };
  }
}
