package com.hospital_system.outpatient.entity;

public enum AppointmentState {
  BOOKED,
  CHECKED_IN,
  COMPLETED,
  CANCELLED,
  NO_SHOW;

  public boolean isActive() {
    return this == BOOKED || this == CHECKED_IN || this == COMPLETED;
  }

  public boolean canMoveTo(AppointmentState next) {
    return switch (this) {
      case BOOKED -> next == CHECKED_IN || next == CANCELLED || next == NO_SHOW;
      case CHECKED_IN -> next == COMPLETED;
      case COMPLETED, CANCELLED, NO_SHOW -> false;
    };
  }
}
