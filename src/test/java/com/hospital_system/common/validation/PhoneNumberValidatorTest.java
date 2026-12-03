package com.hospital_system.common.validation;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class PhoneNumberValidatorTest {

  @Test
  void acceptsTheCommonKenyanFormats() {
    assertThat(PhoneNumberValidator.isValid("0712345678")).isTrue();
    assertThat(PhoneNumberValidator.isValid("+254712345678")).isTrue();
    assertThat(PhoneNumberValidator.isValid("254112345678")).isTrue();
  }

  @Test
  void rejectsWrongNumbers() {
    assertThat(PhoneNumberValidator.isValid("12345")).isFalse();
    assertThat(PhoneNumberValidator.isValid("0612345678")).isFalse();
    assertThat(PhoneNumberValidator.isValid("07123456789")).isFalse();
    assertThat(PhoneNumberValidator.isValid(null)).isFalse();
  }

  @Test
  void normalize_givesOneFormatForAllInputs() {
    assertThat(PhoneNumberValidator.normalize("0712345678")).isEqualTo("+254712345678");
    assertThat(PhoneNumberValidator.normalize("254712345678")).isEqualTo("+254712345678");
    assertThat(PhoneNumberValidator.normalize(" +254712345678 ")).isEqualTo("+254712345678");
  }
}
