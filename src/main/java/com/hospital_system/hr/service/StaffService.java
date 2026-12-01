package com.hospital_system.hr.service;

import com.hospital_system.common.exception.BusinessRuleException;
import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.hr.dto.CreateStaffRequest;
import com.hospital_system.hr.dto.StaffResponse;
import com.hospital_system.hr.dto.UpdateStaffRequest;
import com.hospital_system.hr.entity.Department;
import com.hospital_system.hr.entity.EmployeeType;
import com.hospital_system.hr.entity.EmploymentType;
import com.hospital_system.hr.entity.Staff;
import com.hospital_system.hr.entity.StaffStatus;
import com.hospital_system.hr.repository.DepartmentRepository;
import com.hospital_system.hr.repository.EmployeeTypeRepository;
import com.hospital_system.hr.repository.EmploymentTypeRepository;
import com.hospital_system.hr.repository.StaffRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StaffService {

  private final StaffRepository staffRepository;
  private final DepartmentRepository departmentRepository;
  private final EmployeeTypeRepository employeeTypeRepository;
  private final EmploymentTypeRepository employmentTypeRepository;

  public StaffService(
      StaffRepository staffRepository,
      DepartmentRepository departmentRepository,
      EmployeeTypeRepository employeeTypeRepository,
      EmploymentTypeRepository employmentTypeRepository) {
    this.staffRepository = staffRepository;
    this.departmentRepository = departmentRepository;
    this.employeeTypeRepository = employeeTypeRepository;
    this.employmentTypeRepository = employmentTypeRepository;
  }

  @Transactional
  public StaffResponse create(CreateStaffRequest request) {
    String employeeId = request.employeeId().trim();
    if (staffRepository.existsByEmployeeId(employeeId)) {
      throw new ConflictException("Employee id already in use: " + employeeId);
    }
    Staff staff =
        new Staff(
            employeeId,
            request.firstName().trim(),
            request.lastName().trim(),
            findEmployeeType(request.employeeTypeId()),
            findEmploymentType(request.employmentTypeId()),
            request.jobTitle().trim(),
            findDepartment(request.departmentId()),
            request.hireDate(),
            request.salary());
    return StaffResponse.from(staffRepository.save(staff));
  }

  @Transactional(readOnly = true)
  public StaffResponse get(Integer id) {
    return StaffResponse.from(find(id));
  }

  @Transactional(readOnly = true)
  public Page<StaffResponse> list(Integer departmentId, Pageable pageable) {
    Page<Staff> page =
        departmentId == null
            ? staffRepository.findAll(pageable)
            : staffRepository.findByDepartmentId(departmentId, pageable);
    return page.map(StaffResponse::from);
  }

  @Transactional
  public StaffResponse update(Integer id, UpdateStaffRequest request) {
    Staff staff = find(id);
    if (staff.getStatus() == StaffStatus.TERMINATED) {
      throw new BusinessRuleException("Terminated staff cannot be edited");
    }
    staff.updateDetails(
        request.firstName().trim(),
        request.lastName().trim(),
        findEmployeeType(request.employeeTypeId()),
        findEmploymentType(request.employmentTypeId()),
        request.jobTitle().trim(),
        findDepartment(request.departmentId()),
        request.salary());
    return StaffResponse.from(staff);
  }

  @Transactional
  public StaffResponse changeStatus(Integer id, StaffStatus newStatus) {
    Staff staff = find(id);
    if (staff.getStatus() == StaffStatus.TERMINATED) {
      throw new BusinessRuleException("Terminated is final; the status cannot change");
    }
    if (staff.getStatus() == newStatus) {
      throw new BusinessRuleException("Staff member is already " + newStatus);
    }
    if (newStatus == StaffStatus.TERMINATED && departmentRepository.existsByHeadOfDepartment(id)) {
      throw new BusinessRuleException(
          "Assign a new department head before terminating this staff member");
    }
    staff.changeStatus(newStatus);
    return StaffResponse.from(staff);
  }

  @Transactional
  public StaffResponse linkUser(Integer staffId, Integer userId) {
    Staff staff = find(staffId);
    if (staff.getUserId() != null) {
      throw new ConflictException("Staff member already has a login");
    }
    if (staffRepository.existsByUserId(userId)) {
      throw new ConflictException("That user is already linked to another staff member");
    }
    staff.linkUser(userId);
    // flush now so an unknown userId fails here (foreign key), not later at commit
    staffRepository.saveAndFlush(staff);
    return StaffResponse.from(staff);
  }

  private Staff find(Integer id) {
    return staffRepository.findById(id).orElseThrow(() -> new NotFoundException("Staff", id));
  }

  private Department findDepartment(Integer id) {
    return departmentRepository
        .findById(id)
        .orElseThrow(() -> new NotFoundException("Department", id));
  }

  private EmployeeType findEmployeeType(Integer id) {
    return employeeTypeRepository
        .findById(id)
        .orElseThrow(() -> new NotFoundException("EmployeeType", id));
  }

  private EmploymentType findEmploymentType(Integer id) {
    return employmentTypeRepository
        .findById(id)
        .orElseThrow(() -> new NotFoundException("EmploymentType", id));
  }
}
