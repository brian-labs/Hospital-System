package com.hospital_system.hr.service;

import com.hospital_system.hr.dto.LookupResponse;
import com.hospital_system.hr.repository.EmployeeTypeRepository;
import com.hospital_system.hr.repository.EmploymentTypeRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LookupService {

  private final EmployeeTypeRepository employeeTypeRepository;
  private final EmploymentTypeRepository employmentTypeRepository;

  public LookupService(
      EmployeeTypeRepository employeeTypeRepository,
      EmploymentTypeRepository employmentTypeRepository) {
    this.employeeTypeRepository = employeeTypeRepository;
    this.employmentTypeRepository = employmentTypeRepository;
  }

  @Transactional(readOnly = true)
  public List<LookupResponse> employeeTypes() {
    return employeeTypeRepository.findAll().stream()
        .map(t -> new LookupResponse(t.getId(), t.getTypeName()))
        .toList();
  }

  @Transactional(readOnly = true)
  public List<LookupResponse> employmentTypes() {
    return employmentTypeRepository.findAll().stream()
        .map(t -> new LookupResponse(t.getId(), t.getTypeName()))
        .toList();
  }
}
