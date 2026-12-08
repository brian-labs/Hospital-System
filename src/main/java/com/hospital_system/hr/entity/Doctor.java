package com.hospital_system.hr.entity;

import com.hospital_system.common.domain.BaseEntity;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;

@Entity
@Table(name = "Doctor")
@AttributeOverride(name = "id", column = @Column(name = "Doctorid"))
public class Doctor extends BaseEntity {

  @OneToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "Staffid", nullable = false, unique = true, updatable = false)
  private Staff staff;

  @Column(name = "Speciality", nullable = false, length = 100)
  private String speciality;

  @Column(name = "ConsultationFee", nullable = false, precision = 10, scale = 2)
  private BigDecimal consultationFee;

  protected Doctor() {}

  public Doctor(Staff staff, String speciality, BigDecimal consultationFee) {
    this.staff = staff;
    this.speciality = speciality;
    this.consultationFee = consultationFee;
  }

  public Staff getStaff() {
    return staff;
  }

  public String getSpeciality() {
    return speciality;
  }

  public BigDecimal getConsultationFee() {
    return consultationFee;
  }

  public void update(String speciality, BigDecimal consultationFee) {
    this.speciality = speciality;
    this.consultationFee = consultationFee;
  }
}
