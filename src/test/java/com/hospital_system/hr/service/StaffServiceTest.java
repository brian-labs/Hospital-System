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
import com.hospital_system.hr.dto.CreateStaffRequest;
import com.hospital_system.hr.dto.StaffResponse;
import com.hospital_system.hr.entity.Department;
import com.hospital_system.hr.entity.EmployeeType;
import com.hospital_system.hr.entity.EmploymentType;
import com.hospital_system.hr.entity.Staff;
import com.hospital_system.hr.entity.StaffStatus;
import com.hospital_system.hr.repository.DepartmentRepository;
import com.hospital_system.hr.repository.EmployeeTypeRepository;
import com.hospital_system.hr.repository.EmploymentTypeRepository;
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
class StaffServiceTest {

  @Mock StaffRepository staffRepository;
  @Mock DepartmentRepository departmentRepository;
  @Mock EmployeeTypeRepository employeeTypeRepository;
  @Mock EmploymentTypeRepository employmentTypeRepository;

  private StaffService service;

  @BeforeEach
  void setUp() {
    service =
        new StaffService(
            staffRepository,
            departmentRepository,
            employeeTypeRepository,
            employmentTypeRepository);
  }

  private static Department department() {
    Department department = new Department("Outpatient");
    ReflectionTestUtils.setField(department, "id", 1);
    return department;
  }

  private static Staff staff(int id) {
    Staff staff =
        new Staff(
            "EMP-" + id,
            "Mary",
            "Otieno",
            new EmployeeType("Doctor"),
            new EmploymentType("Full-time"),
            "Physician",
            department(),
            LocalDate.of(2026, 1, 15),
            new BigDecimal("1000.00"));
    ReflectionTestUtils.setField(staff, "id", id);
    return staff;
  }

  private static CreateStaffRequest createRequest(String employeeId) {
    return new CreateStaffRequest(
        employeeId,
        "Mary",
        "Otieno",
        1,
        1,
        "Physician",
        1,
        LocalDate.of(2026, 1, 15),
        new BigDecimal("1000.00"));
  }

  // ---------- create ----------

  @Test
  void create_duplicateEmployeeId_throwsConflict() {
    when(staffRepository.existsByEmployeeId("EMP-9")).thenReturn(true);

    assertThatThrownBy(() -> service.create(createRequest("EMP-9")))
        .isInstanceOf(ConflictException.class);

    verify(staffRepository, never()).save(any(Staff.class));
  }

  @Test
  void create_unknownDepartment_throwsNotFound() {
    when(employeeTypeRepository.findById(1)).thenReturn(Optional.of(new EmployeeType("Doctor")));
    when(employmentTypeRepository.findById(1))
        .thenReturn(Optional.of(new EmploymentType("Full-time")));
    when(departmentRepository.findById(1)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> service.create(createRequest("EMP-9")))
        .isInstanceOf(NotFoundException.class);

    verify(staffRepository, never()).save(any(Staff.class));
  }

  @Test
  void create_validRequest_savesAnActiveStaffMember() {
    when(employeeTypeRepository.findById(1)).thenReturn(Optional.of(new EmployeeType("Doctor")));
    when(employmentTypeRepository.findById(1))
        .thenReturn(Optional.of(new EmploymentType("Full-time")));
    when(departmentRepository.findById(1)).thenReturn(Optional.of(department()));
    when(staffRepository.save(any(Staff.class))).thenAnswer(inv -> inv.getArgument(0));

    StaffResponse response = service.create(createRequest(" EMP-9 "));

    assertThat(response.employeeId()).isEqualTo("EMP-9");
    assertThat(response.status()).isEqualTo(StaffStatus.ACTIVE);
    assertThat(response.departmentName()).isEqualTo("Outpatient");
  }

  // ---------- changeStatus ----------

  @Test
  void changeStatus_terminatedIsFinal() {
    Staff staff = staff(5);
    staff.changeStatus(StaffStatus.TERMINATED);
    when(staffRepository.findById(5)).thenReturn(Optional.of(staff));

    assertThatThrownBy(() -> service.changeStatus(5, StaffStatus.ACTIVE))
        .isInstanceOf(BusinessRuleException.class);
  }

  @Test
  void changeStatus_toTheSameStatus_throwsBusinessRule() {
    when(staffRepository.findById(5)).thenReturn(Optional.of(staff(5)));

    assertThatThrownBy(() -> service.changeStatus(5, StaffStatus.ACTIVE))
        .isInstanceOf(BusinessRuleException.class);
  }

  @Test
  void changeStatus_terminatingADepartmentHead_throwsBusinessRule() {
    when(staffRepository.findById(5)).thenReturn(Optional.of(staff(5)));
    when(departmentRepository.existsByHeadOfDepartment(5)).thenReturn(true);

    assertThatThrownBy(() -> service.changeStatus(5, StaffStatus.TERMINATED))
        .isInstanceOf(BusinessRuleException.class);
  }

  @Test
  void changeStatus_toSuspended_updatesTheStatus() {
    when(staffRepository.findById(5)).thenReturn(Optional.of(staff(5)));

    StaffResponse response = service.changeStatus(5, StaffStatus.SUSPENDED);

    assertThat(response.status()).isEqualTo(StaffStatus.SUSPENDED);
  }

  // ---------- linkUser ----------

  @Test
  void linkUser_staffAlreadyHasALogin_throwsConflict() {
    Staff staff = staff(5);
    staff.linkUser(3);
    when(staffRepository.findById(5)).thenReturn(Optional.of(staff));

    assertThatThrownBy(() -> service.linkUser(5, 7)).isInstanceOf(ConflictException.class);
  }

  @Test
  void linkUser_userAlreadyLinkedToSomeoneElse_throwsConflict() {
    when(staffRepository.findById(5)).thenReturn(Optional.of(staff(5)));
    when(staffRepository.existsByUserId(7)).thenReturn(true);

    assertThatThrownBy(() -> service.linkUser(5, 7)).isInstanceOf(ConflictException.class);

    verify(staffRepository, never()).saveAndFlush(any(Staff.class));
  }

  @Test
  void linkUser_freeUser_linksAndFlushes() {
    Staff staff = staff(5);
    when(staffRepository.findById(5)).thenReturn(Optional.of(staff));

    StaffResponse response = service.linkUser(5, 7);

    assertThat(response.userId()).isEqualTo(7);
    verify(staffRepository).saveAndFlush(staff);
  }
}
