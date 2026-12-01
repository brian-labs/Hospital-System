package com.hospital_system.hr.dto;

import com.hospital_system.hr.entity.Staff;
import com.hospital_system.hr.entity.StaffStatus;
import java.math.BigDecimal;
import java.time.LocalDate;

public record StaffResponse(
    Integer staffId,
    Integer userId,
    String employeeId,
    String firstName,
    String lastName,
    String employeeType,
    String employmentType,
    String jobTitle,
    Integer departmentId,
    String departmentName,
    LocalDate hireDate,
    StaffStatus status,
    BigDecimal salary) {

  public static StaffResponse from(Staff s) {
    return new StaffResponse(
        s.getId(),
        s.getUserId(),
        s.getEmployeeId(),
        s.getFirstName(),
        s.getLastName(),
        s.getEmployeeType().getTypeName(),
        s.getEmploymentType().getTypeName(),
        s.getJobTitle(),
        s.getDepartment().getId(),
        s.getDepartment().getDepartmentName(),
        s.getHireDate(),
        s.getStatus(),
        s.getSalary());
  }

  public StaffResponse withoutSalary() {
    return new StaffResponse(
        staffId,
        userId,
        employeeId,
        firstName,
        lastName,
        employeeType,
        employmentType,
        jobTitle,
        departmentId,
        departmentName,
        hireDate,
        status,
        null);
  }
}
