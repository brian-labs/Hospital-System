package com.hospital_system.patient.dto;

import static org.assertj.core.api.Assertions.assertThat;

import com.hospital_system.patient.entity.Gender;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class RegisterPatientRequestTest {

  private static final Validator VALIDATOR =
      Validation.buildDefaultValidatorFactory().getValidator();

  private RegisterPatientRequest request(String phone, String nationalId, LocalDate dob) {
    return new RegisterPatientRequest(
        "Jane Wanjiku", dob, Gender.FEMALE, phone, "Mother 0722000111", nationalId);
  }

  private java.util.List<String> badFields(RegisterPatientRequest request) {
    return VALIDATOR.validate(request).stream()
        .map(v -> v.getPropertyPath().toString())
        .sorted()
        .toList();
  }

  @Test
  void validRequest_hasNoViolations() {
    assertThat(badFields(request("0712345678", "12345678", LocalDate.of(1990, 5, 1)))).isEmpty();
  }

  @Test
  void badPhone_isRejected() {
    assertThat(badFields(request("12345", "12345678", LocalDate.of(1990, 5, 1))))
        .containsExactly("phone");
  }

  @Test
  void badNationalId_isRejected() {
    assertThat(badFields(request("0712345678", "12ab", LocalDate.of(1990, 5, 1))))
        .containsExactly("nationalId");
  }

  @Test
  void birthDateInTheFuture_isRejected() {
    assertThat(badFields(request("0712345678", "12345678", LocalDate.now().plusDays(1))))
        .containsExactly("dateOfBirth");
  }
}
