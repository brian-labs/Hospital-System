package com.hospital_system.common.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class ValidNationalIdValidator implements ConstraintValidator<ValidNationalId, String> {

  @Override
  public boolean isValid(String value, ConstraintValidatorContext context) {
    return value == null || value.isBlank() || NationalIdValidator.isValid(value);
  }
}
