package com.hospital_system.patient.dto;

import static org.assertj.core.api.Assertions.assertThat;

import com.hospital_system.patient.entity.Gender;
import com.hospital_system.patient.entity.Patient;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class PatientResponseTest {

  private Patient patient(LocalDate dob) {
    return new Patient(
        "MRN-000001", "Jane Wanjiku", dob, Gender.FEMALE, "+254712345678", "Mother", "12345678");
  }

  @Test
  void age_countsFullYearsOnly() {
    LocalDate today = LocalDate.of(2026, 12, 1);

    assertThat(PatientResponse.from(patient(LocalDate.of(2000, 12, 1)), today).age()).isEqualTo(26);
    assertThat(PatientResponse.from(patient(LocalDate.of(2000, 12, 2)), today).age()).isEqualTo(25);
  }

  @Test
  void withMaskedNationalId_showsOnlyTheLastThreeDigits() {
    PatientResponse response =
        PatientResponse.from(patient(LocalDate.of(2000, 1, 1)), LocalDate.of(2026, 12, 1));

    assertThat(response.withMaskedNationalId().nationalId()).isEqualTo("****678");
    assertThat(response.nationalId()).isEqualTo("12345678");
  }
}
