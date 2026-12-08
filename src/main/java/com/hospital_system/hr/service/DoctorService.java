package com.hospital_system.hr.service;

import com.hospital_system.common.exception.BusinessRuleException;
import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.hr.dto.CreateDoctorRequest;
import com.hospital_system.hr.dto.DoctorResponse;
import com.hospital_system.hr.dto.UpdateDoctorRequest;
import com.hospital_system.hr.entity.Doctor;
import com.hospital_system.hr.entity.Staff;
import com.hospital_system.hr.entity.StaffStatus;
import com.hospital_system.hr.repository.DoctorRepository;
import com.hospital_system.hr.repository.StaffRepository;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DoctorService {

  private static final String DOCTOR_TYPE = "Doctor";

  private final DoctorRepository doctorRepository;
  private final StaffRepository staffRepository;

  public DoctorService(DoctorRepository doctorRepository, StaffRepository staffRepository) {
    this.doctorRepository = doctorRepository;
    this.staffRepository = staffRepository;
  }

  @Transactional
  public DoctorResponse create(CreateDoctorRequest request) {
    Staff staff =
        staffRepository
            .findById(request.staffId())
            .orElseThrow(() -> new NotFoundException("Staff", request.staffId()));

    if (staff.getStatus() != StaffStatus.ACTIVE) {
      throw new BusinessRuleException("Only active staff can be registered as doctors");
    }
    if (!DOCTOR_TYPE.equalsIgnoreCase(staff.getEmployeeType().getTypeName())) {
      throw new BusinessRuleException("This staff member is not employed as a Doctor");
    }
    if (doctorRepository.existsByStaffId(staff.getId())) {
      throw new ConflictException("This staff member is already registered as a doctor");
    }

    Doctor saved =
        doctorRepository.save(
            new Doctor(staff, request.speciality().trim(), request.consultationFee()));
    return DoctorResponse.from(saved);
  }

  @Transactional(readOnly = true)
  public DoctorResponse get(Integer id) {
    return DoctorResponse.from(find(id));
  }

  @Transactional(readOnly = true)
  public Page<DoctorResponse> list(String speciality, Pageable pageable) {
    Page<Doctor> page =
        (speciality == null || speciality.isBlank())
            ? doctorRepository.findAll(pageable)
            : doctorRepository.findBySpecialityContainingIgnoreCase(speciality.trim(), pageable);
    return page.map(DoctorResponse::from);
  }

  @Transactional
  public DoctorResponse update(Integer id, UpdateDoctorRequest request) {
    Doctor doctor = find(id);
    doctor.update(request.speciality().trim(), request.consultationFee());
    return DoctorResponse.from(doctor);
  }

  @Transactional(readOnly = true)
  public Optional<DoctorResponse> findByStaffId(Integer staffId) {
    return doctorRepository.findByStaffId(staffId).map(DoctorResponse::from);
  }

  private Doctor find(Integer id) {
    return doctorRepository.findById(id).orElseThrow(() -> new NotFoundException("Doctor", id));
  }
}
