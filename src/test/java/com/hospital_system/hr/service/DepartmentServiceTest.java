package com.hospital_system.hr.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.hospital_system.common.exception.BusinessRuleException;
import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.hr.dto.DepartmentRequest;
import com.hospital_system.hr.dto.DepartmentResponse;
import com.hospital_system.hr.entity.Department;
import com.hospital_system.hr.entity.EmployeeType;
import com.hospital_system.hr.entity.EmploymentType;
import com.hospital_system.hr.entity.Staff;
import com.hospital_system.hr.entity.StaffStatus;
import com.hospital_system.hr.repository.DepartmentRepository;
import com.hospital_system.hr.repository.StaffRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class DepartmentServiceTest {

  @Mock DepartmentRepository departmentRepository;
  @Mock StaffRepository staffRepository;

  private DepartmentService service;

  @BeforeEach
  void setUp() {
    service = new DepartmentService(departmentRepository, staffRepository);
  }

  private static Department department(int id, String name) {
    Department department = new Department(name);
    ReflectionTestUtils.setField(department, "id", id);
    return department;
  }

  private static Staff staffIn(Department department, int id) {
    Staff staff =
        new Staff(
            "EMP-" + id,
            "Mary",
            "Otieno",
            new EmployeeType("Doctor"),
            new EmploymentType("Full-time"),
            "Physician",
            department,
            LocalDate.of(2026, 1, 15),
            new BigDecimal("1000.00"));
    ReflectionTestUtils.setField(staff, "id", id);
    return staff;
  }

  @Test
  void create_duplicateName_throwsConflict() {
    when(departmentRepository.existsByDepartmentName("Pharmacy")).thenReturn(true);

    assertThatThrownBy(() -> service.create(new DepartmentRequest("Pharmacy")))
        .isInstanceOf(ConflictException.class);

    verify(departmentRepository, never()).save(any(Department.class));
  }

  @Test
  void rename_toNameOfAnotherDepartment_throwsConflict() {
    when(departmentRepository.findById(1)).thenReturn(Optional.of(department(1, "Outpatient")));
    when(departmentRepository.existsByDepartmentName("Pharmacy")).thenReturn(true);

    assertThatThrownBy(() -> service.rename(1, new DepartmentRequest("Pharmacy")))
        .isInstanceOf(ConflictException.class);
  }

  @Test
  void assignHead_unknownStaff_throwsNotFound() {
    when(departmentRepository.findById(1)).thenReturn(Optional.of(department(1, "Outpatient")));
    when(staffRepository.findById(10)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> service.assignHead(1, 10)).isInstanceOf(NotFoundException.class);
  }

  @Test
  void assignHead_staffFromAnotherDepartment_throwsBusinessRule() {
    Department outpatient = department(1, "Outpatient");
    Department pharmacy = department(2, "Pharmacy");
    when(departmentRepository.findById(1)).thenReturn(Optional.of(outpatient));
    when(staffRepository.findById(10)).thenReturn(Optional.of(staffIn(pharmacy, 10)));

    assertThatThrownBy(() -> service.assignHead(1, 10)).isInstanceOf(BusinessRuleException.class);
    assertThat(outpatient.getHeadOfDepartment()).isNull();
  }

  @Test
  void assignHead_inactiveStaff_throwsBusinessRule() {
    Department outpatient = department(1, "Outpatient");
    Staff staff = staffIn(outpatient, 10);
    staff.changeStatus(StaffStatus.INACTIVE);
    when(departmentRepository.findById(1)).thenReturn(Optional.of(outpatient));
    when(staffRepository.findById(10)).thenReturn(Optional.of(staff));

    assertThatThrownBy(() -> service.assignHead(1, 10)).isInstanceOf(BusinessRuleException.class);
  }

  @Test
  void assignHead_activeStaffOfTheDepartment_setsTheHead() {
    Department outpatient = department(1, "Outpatient");
    when(departmentRepository.findById(1)).thenReturn(Optional.of(outpatient));
    when(staffRepository.findById(10)).thenReturn(Optional.of(staffIn(outpatient, 10)));

    DepartmentResponse response = service.assignHead(1, 10);

    assertThat(response.headOfDepartment()).isEqualTo(10);
    assertThat(outpatient.getHeadOfDepartment()).isEqualTo(10);
  }
}
