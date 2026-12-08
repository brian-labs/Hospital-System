package com.hospital_system.outpatient.entity;

import com.hospital_system.common.domain.BaseEntity;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "AppointmentStatus")
@AttributeOverride(name = "id", column = @Column(name = "Appointmentstatusid"))
public class AppointmentStatus extends BaseEntity {

  @Column(name = "StatusName", nullable = false, length = 30)
  private String statusName;

  protected AppointmentStatus() {}

  public AppointmentStatus(String statusName) {
    this.statusName = statusName;
  }

  public String getStatusName() {
    return statusName;
  }
}
