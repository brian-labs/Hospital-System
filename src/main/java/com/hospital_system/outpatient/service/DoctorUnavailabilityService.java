package com.hospital_system.outpatient.service;

import com.hospital_system.common.exception.BusinessRuleException;
import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.hr.service.DoctorService;
import com.hospital_system.outpatient.dto.DoctorUnavailabilityRequest;
import com.hospital_system.outpatient.dto.DoctorUnavailabilityResponse;
import com.hospital_system.outpatient.entity.DoctorUnavailability;
import com.hospital_system.outpatient.repository.DoctorUnavailabilityRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DoctorUnavailabilityService {

  private final DoctorUnavailabilityRepository repository;
  private final DoctorService doctorService;
  private final Clock clock;
  private final AppointmentReschedulingService reschedulingService;

  public DoctorUnavailabilityService(
      DoctorUnavailabilityRepository repository,
      DoctorService doctorService,
      Clock clock,
      AppointmentReschedulingService reschedulingService) {
    this.repository = repository;
    this.doctorService = doctorService;
    this.clock = clock;
    this.reschedulingService = reschedulingService;
  }

  @Transactional
  public DoctorUnavailabilityResponse add(Integer doctorId, DoctorUnavailabilityRequest request) {

    validate(request);
    doctorService.get(doctorId);

    boolean overlaps =
        repository.findByDoctorIdAndUnavailableDate(doctorId, request.unavailableDate()).stream()
            .anyMatch(existing -> overlaps(existing, request));

    if (overlaps) {
      throw new ConflictException("This unavailability overlaps an existing block for that date");
    }

    DoctorUnavailability saved =
        repository.save(
            new DoctorUnavailability(
                doctorId,
                request.unavailableDate(),
                request.startTime(),
                request.endTime(),
                request.reason()));

    reschedulingService.markAffectedByUnavailability(saved);

    return DoctorUnavailabilityResponse.from(saved);
  }

  @Transactional(readOnly = true)
  public List<DoctorUnavailabilityResponse> list(Integer doctorId) {
    doctorService.get(doctorId);

    return repository.findByDoctorId(doctorId).stream()
        .sorted(
            java.util.Comparator.comparing(DoctorUnavailability::getUnavailableDate)
                .thenComparing(item ->
                    item.getStartTime() == null ? java.time.LocalTime.MIN : item.getStartTime()))
        .map(DoctorUnavailabilityResponse::from)
        .toList();
  }

  @Transactional
  public void delete(Integer id) {
    DoctorUnavailability item =
        repository
            .findById(id)
            .orElseThrow(() -> new NotFoundException("DoctorUnavailability", id));

    repository.delete(item);
  }

  private void validate(DoctorUnavailabilityRequest request) {
    if (request.unavailableDate() == null) {
      throw new BusinessRuleException("Unavailable date is required");
    }

    if (request.unavailableDate().isBefore(LocalDate.now(clock))) {
      throw new BusinessRuleException("Unavailability cannot be added for a past date");
    }

    boolean startMissing = request.startTime() == null;
    boolean endMissing = request.endTime() == null;

    if (startMissing != endMissing) {
      throw new BusinessRuleException(
          "Provide both start time and end time, or leave both empty for a full-day block");
    }

    if (!startMissing && !request.endTime().isAfter(request.startTime())) {
      throw new BusinessRuleException("End time must be after start time");
    }
  }

  private boolean overlaps(DoctorUnavailability existing, DoctorUnavailabilityRequest request) {

    // A full-day block overlaps every other block on that date.
    if (existing.getStartTime() == null || request.startTime() == null) {
      return true;
    }

    return request.startTime().isBefore(existing.getEndTime())
        && existing.getStartTime().isBefore(request.endTime());
  }
}
