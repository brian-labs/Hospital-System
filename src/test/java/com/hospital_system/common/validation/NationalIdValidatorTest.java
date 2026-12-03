package com.hospital_system.common.validation;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class NationalIdValidatorTest {

  @Test
  void acceptsSevenOrEightDigits() {
    assertThat(NationalIdValidator.isValid("1234567")).isTrue();
    assertThat(NationalIdValidator.isValid("12345678")).isTrue();
  }

  @Test
  void rejectsEverythingElse() {
    assertThat(NationalIdValidator.isValid("123456")).isFalse();
    assertThat(NationalIdValidator.isValid("123456789")).isFalse();
    assertThat(NationalIdValidator.isValid("abc12345")).isFalse();
    assertThat(NationalIdValidator.isValid(null)).isFalse();
  }
}
