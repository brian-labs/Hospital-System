package com.hospital_system.hr.service;

import com.hospital_system.common.exception.BusinessRuleException;
import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.hr.dto.DepartmentRequest;
import com.hospital_system.hr.dto.DepartmentResponse;
import com.hospital_system.hr.entity.Department;
import com.hospital_system.hr.entity.Staff;
import com.hospital_system.hr.entity.StaffStatus;
import com.hospital_system.hr.repository.DepartmentRepository;
import com.hospital_system.hr.repository.StaffRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DepartmentService {

  private final DepartmentRepository departmentRepository;
  private final StaffRepository staffRepository;

  public DepartmentService(
      DepartmentRepository departmentRepository, StaffRepository staffRepository) {
    this.departmentRepository = departmentRepository;
    this.staffRepository = staffRepository;
  }

  @Transactional
  public DepartmentResponse create(DepartmentRequest request) {
    String name = request.departmentName().trim();
    if (departmentRepository.existsByDepartmentName(name)) {
      throw new ConflictException("Department already exists: " + name);
    }
    return DepartmentResponse.from(departmentRepository.save(new Department(name)));
  }

  @Transactional(readOnly = true)
  public DepartmentResponse get(Integer id) {
    return DepartmentResponse.from(find(id));
  }

  @Transactional(readOnly = true)
  public List<DepartmentResponse> list() {
    return departmentRepository.findAll().stream().map(DepartmentResponse::from).toList();
  }

  @Transactional
  public DepartmentResponse rename(Integer id, DepartmentRequest request) {
    Department department = find(id);
    String name = request.departmentName().trim();
    if (!department.getDepartmentName().equals(name)
        && departmentRepository.existsByDepartmentName(name)) {
      throw new ConflictException("Department already exists: " + name);
    }
    department.rename(name);
    return DepartmentResponse.from(department);
  }

  @Transactional
  public DepartmentResponse assignHead(Integer departmentId, Integer staffId) {
    Department department = find(departmentId);
    Staff staff =
        staffRepository
            .findById(staffId)
            .orElseThrow(() -> new NotFoundException("Staff", staffId));
    if (!staff.getDepartment().getId().equals(departmentId)) {
      throw new BusinessRuleException("The head must work in this department");
    }
    if (staff.getStatus() != StaffStatus.ACTIVE) {
      throw new BusinessRuleException("The head must be an active staff member");
    }
    department.assignHead(staffId);
    return DepartmentResponse.from(department);
  }

  private Department find(Integer id) {
    return departmentRepository
        .findById(id)
        .orElseThrow(() -> new NotFoundException("Department", id));
  }
}
