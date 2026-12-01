package com.hospital_system.hr.dto;

import com.hospital_system.hr.entity.Department;

public record DepartmentResponse(
    Integer departmentId, String departmentName, Integer headOfDepartment) {

  public static DepartmentResponse from(Department department) {
    return new DepartmentResponse(
        department.getId(), department.getDepartmentName(), department.getHeadOfDepartment());
  }
}
