package com.hospital_system.hr.dto;

import static org.assertj.core.api.Assertions.assertThat;

import com.hospital_system.hr.entity.StaffStatus;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class StaffResponseTest {

  private StaffResponse response() {
    return new StaffResponse(
        5,
        3,
        "EMP-5",
        "Mary",
        "Otieno",
        "Doctor",
        "Full-time",
        "Physician",
        1,
        "Outpatient",
        LocalDate.of(2026, 1, 15),
        StaffStatus.ACTIVE,
        new BigDecimal("150000.00"));
  }

  @Test
  void withoutSalary_hidesOnlyTheSalary() {
    StaffResponse hidden = response().withoutSalary();

    assertThat(hidden.salary()).isNull();
    assertThat(hidden.employeeId()).isEqualTo("EMP-5");
    assertThat(hidden.departmentName()).isEqualTo("Outpatient");
    assertThat(hidden.status()).isEqualTo(StaffStatus.ACTIVE);
  }

  @Test
  void original_keepsItsSalary() {
    StaffResponse original = response();
    original.withoutSalary();

    assertThat(original.salary()).isEqualByComparingTo("150000.00");
  }
}
