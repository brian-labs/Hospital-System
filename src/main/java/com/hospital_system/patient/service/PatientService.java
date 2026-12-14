package com.hospital_system.patient.service;

import com.hospital_system.common.events.EventPublisher;
import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.common.validation.PhoneNumberValidator;
import com.hospital_system.patient.dto.PatientResponse;
import com.hospital_system.patient.dto.RegisterPatientRequest;
import com.hospital_system.patient.dto.UpdatePatientRequest;
import com.hospital_system.patient.entity.Patient;
import com.hospital_system.patient.event.PatientRegistered;
import com.hospital_system.patient.repository.PatientRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PatientService {

  private final PatientRepository patientRepository;
  private final EventPublisher eventPublisher;
  private final Clock clock;

  public PatientService(
      PatientRepository patientRepository, EventPublisher eventPublisher, Clock clock) {
    this.patientRepository = patientRepository;
    this.eventPublisher = eventPublisher;
    this.clock = clock;
  }

  @Transactional
  public PatientResponse register(RegisterPatientRequest request) {
    String phone = PhoneNumberValidator.normalize(request.phone());
    String nationalId = request.nationalId().trim();

    if (patientRepository.existsByPhone(phone)) {
      throw new ConflictException("A patient with this phone number already exists");
    }
    if (patientRepository.existsByNationalId(nationalId)) {
      throw new ConflictException("A patient with this national id already exists");
    }

    String mrn = String.format("MRN-%06d", patientRepository.nextMrnNumber());
    Patient saved =
        patientRepository.save(
            new Patient(
                mrn,
                request.fullName().trim(),
                request.dateOfBirth(),
                request.gender(),
                phone,
                request.emergencyContact().trim(),
                nationalId));
    eventPublisher.publish(new PatientRegistered(saved.getId(), saved.getMrn()));
    return toResponse(saved);
  }

  @Transactional(readOnly = true)
  public PatientResponse get(Integer id) {
    return toResponse(find(id));
  }

  @Transactional(readOnly = true)
  public Map<Integer, PatientResponse> getAllById(Collection<Integer> ids) {
    LocalDate today = LocalDate.now(clock);
    return patientRepository.findAllById(ids).stream()
        .collect(Collectors.toMap(Patient::getId, p -> PatientResponse.from(p, today)));
  }

  @Transactional(readOnly = true)
  public PatientResponse getByMrn(String mrn) {
    return toResponse(
        patientRepository
            .findByMrn(mrn.trim())
            .orElseThrow(() -> new NotFoundException("Patient", mrn)));
  }

  @Transactional(readOnly = true)
  public Page<PatientResponse> list(String q, Pageable pageable) {
    Page<Patient> page =
        (q == null || q.isBlank())
            ? patientRepository.findAll(pageable)
            : patientRepository.search(q.trim(), pageable);
    LocalDate today = LocalDate.now(clock);
    return page.map(p -> PatientResponse.from(p, today));
  }

  @Transactional
  public PatientResponse update(Integer id, UpdatePatientRequest request) {
    Patient patient = find(id);
    String phone = PhoneNumberValidator.normalize(request.phone());
    if (patientRepository.existsByPhoneAndIdNot(phone, id)) {
      throw new ConflictException("Another patient already uses this phone number");
    }
    patient.updateDemographics(
        request.fullName().trim(),
        request.dateOfBirth(),
        request.gender(),
        phone,
        request.emergencyContact().trim());
    return toResponse(patient);
  }

  private Patient find(Integer id) {
    return patientRepository.findById(id).orElseThrow(() -> new NotFoundException("Patient", id));
  }

  private PatientResponse toResponse(Patient patient) {
    return PatientResponse.from(patient, LocalDate.now(clock));
  }
}
