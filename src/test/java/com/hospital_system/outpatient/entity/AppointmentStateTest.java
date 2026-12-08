package com.hospital_system.outpatient.entity;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class AppointmentStateTest {

  @Test
  void booked_canBeCheckedInCancelledOrNoShow_butNotCompletedDirectly() {
    assertThat(AppointmentState.BOOKED.canMoveTo(AppointmentState.CHECKED_IN)).isTrue();
    assertThat(AppointmentState.BOOKED.canMoveTo(AppointmentState.CANCELLED)).isTrue();
    assertThat(AppointmentState.BOOKED.canMoveTo(AppointmentState.NO_SHOW)).isTrue();
    assertThat(AppointmentState.BOOKED.canMoveTo(AppointmentState.COMPLETED)).isFalse();
  }

  @Test
  void checkedIn_canOnlyBeCompleted() {
    assertThat(AppointmentState.CHECKED_IN.canMoveTo(AppointmentState.COMPLETED)).isTrue();
    assertThat(AppointmentState.CHECKED_IN.canMoveTo(AppointmentState.CANCELLED)).isFalse();
  }

  @Test
  void finalStates_cannotMoveAnywhere() {
    for (AppointmentState from :
        new AppointmentState[] {
          AppointmentState.COMPLETED, AppointmentState.CANCELLED, AppointmentState.NO_SHOW
        }) {
      for (AppointmentState to : AppointmentState.values()) {
        assertThat(from.canMoveTo(to)).as(from + " -> " + to).isFalse();
      }
    }
  }

  @Test
  void onlyCancelledAndNoShowFreeTheSlot() {
    assertThat(AppointmentState.BOOKED.isActive()).isTrue();
    assertThat(AppointmentState.CHECKED_IN.isActive()).isTrue();
    assertThat(AppointmentState.COMPLETED.isActive()).isTrue();
    assertThat(AppointmentState.CANCELLED.isActive()).isFalse();
    assertThat(AppointmentState.NO_SHOW.isActive()).isFalse();
  }
}
