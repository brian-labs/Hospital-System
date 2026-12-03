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
import com.hospital_system.hr.dto.CreateDoctorRequest;
import com.hospital_system.hr.dto.DoctorResponse;
import com.hospital_system.hr.entity.Department;
import com.hospital_system.hr.entity.Doctor;
import com.hospital_system.hr.entity.EmployeeType;
import com.hospital_system.hr.entity.EmploymentType;
import com.hospital_system.hr.entity.Staff;
import com.hospital_system.hr.entity.StaffStatus;
import com.hospital_system.hr.repository.DoctorRepository;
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
class DoctorServiceTest {

  @Mock DoctorRepository doctorRepository;
  @Mock StaffRepository staffRepository;

  private DoctorService service;

  @BeforeEach
  void setUp() {
    service = new DoctorService(doctorRepository, staffRepository);
  }

  private static Staff staff(int id, String employeeType) {
    Staff staff =
        new Staff(
            "EMP-" + id,
            "Mary",
            "Otieno",
            new EmployeeType(employeeType),
            new EmploymentType("Full-time"),
            "Physician",
            new Department("Outpatient"),
            LocalDate.of(2024, 1, 1),
            new BigDecimal("100000"));
    ReflectionTestUtils.setField(staff, "id", id);
    return staff;
  }

  private static CreateDoctorRequest request(int staffId) {
    return new CreateDoctorRequest(staffId, " Cardiology ", new BigDecimal("2500.00"));
  }

  @Test
  void create_unknownStaff_throwsNotFound() {
    when(staffRepository.findById(9)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> service.create(request(9))).isInstanceOf(NotFoundException.class);
    verify(doctorRepository, never()).save(any(Doctor.class));
  }

  @Test
  void create_inactiveStaff_isRejected() {
    Staff staff = staff(1, "Doctor");
    staff.changeStatus(StaffStatus.INACTIVE);
    when(staffRepository.findById(1)).thenReturn(Optional.of(staff));

    assertThatThrownBy(() -> service.create(request(1))).isInstanceOf(BusinessRuleException.class);
    verify(doctorRepository, never()).save(any(Doctor.class));
  }

  @Test
  void create_staffThatIsNotADoctorType_isRejected() {
    when(staffRepository.findById(1)).thenReturn(Optional.of(staff(1, "Nurse")));

    assertThatThrownBy(() -> service.create(request(1))).isInstanceOf(BusinessRuleException.class);
    verify(doctorRepository, never()).save(any(Doctor.class));
  }

  @Test
  void create_alreadyADoctor_throwsConflict() {
    when(staffRepository.findById(1)).thenReturn(Optional.of(staff(1, "Doctor")));
    when(doctorRepository.existsByStaffId(1)).thenReturn(true);

    assertThatThrownBy(() -> service.create(request(1))).isInstanceOf(ConflictException.class);
    verify(doctorRepository, never()).save(any(Doctor.class));
  }

  @Test
  void create_validRequest_savesDoctorWithTrimmedSpeciality() {
    when(staffRepository.findById(1)).thenReturn(Optional.of(staff(1, "Doctor")));
    when(doctorRepository.save(any(Doctor.class))).thenAnswer(inv -> inv.getArgument(0));

    DoctorResponse response = service.create(request(1));

    assertThat(response.speciality()).isEqualTo("Cardiology");
    assertThat(response.fullName()).isEqualTo("Mary Otieno");
    assertThat(response.consultationFee()).isEqualByComparingTo("2500.00");
  }
}
