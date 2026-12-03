package com.hospital_system.common.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class ValidPhoneValidator implements ConstraintValidator<ValidPhone, String> {

  @Override
  public boolean isValid(String value, ConstraintValidatorContext context) {
    // null and blank are the job of @NotBlank
    return value == null || value.isBlank() || PhoneNumberValidator.isValid(value);
  }
}
