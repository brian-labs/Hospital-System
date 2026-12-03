package com.hospital_system.patient.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.hospital_system.common.events.EventPublisher;
import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.patient.dto.PatientResponse;
import com.hospital_system.patient.dto.RegisterPatientRequest;
import com.hospital_system.patient.dto.UpdatePatientRequest;
import com.hospital_system.patient.entity.Gender;
import com.hospital_system.patient.entity.Patient;
import com.hospital_system.patient.event.PatientRegistered;
import com.hospital_system.patient.repository.PatientRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class PatientServiceTest {

  @Mock PatientRepository patientRepository;
  @Mock EventPublisher eventPublisher;

  private final Clock clock = Clock.fixed(Instant.parse("2026-12-01T08:00:00Z"), ZoneOffset.UTC);
  private PatientService service;

  @BeforeEach
  void setUp() {
    service = new PatientService(patientRepository, eventPublisher, clock);
  }

  private static Patient patient(int id) {
    Patient patient =
        new Patient(
            "MRN-00000" + id,
            "Jane Wanjiku",
            LocalDate.of(2000, 3, 10),
            Gender.FEMALE,
            "+254712345678",
            "Mother 0722000111",
            "12345678");
    ReflectionTestUtils.setField(patient, "id", id);
    return patient;
  }

  private static RegisterPatientRequest registerRequest() {
    return new RegisterPatientRequest(
        " Jane Wanjiku ",
        LocalDate.of(2000, 3, 10),
        Gender.FEMALE,
        "0712345678",
        "Mother 0722000111",
        "12345678");
  }

  // ---------- register ----------

  @Test
  void register_duplicatePhone_throwsConflictAndSavesNothing() {
    when(patientRepository.existsByPhone("+254712345678")).thenReturn(true);

    assertThatThrownBy(() -> service.register(registerRequest()))
        .isInstanceOf(ConflictException.class);

    verify(patientRepository, never()).save(any(Patient.class));
  }

  @Test
  void register_duplicateNationalId_throwsConflictAndSavesNothing() {
    when(patientRepository.existsByNationalId("12345678")).thenReturn(true);

    assertThatThrownBy(() -> service.register(registerRequest()))
        .isInstanceOf(ConflictException.class);

    verify(patientRepository, never()).save(any(Patient.class));
  }

  @Test
  void register_validRequest_generatesMrnNormalizesPhoneAndPublishesEvent() {
    when(patientRepository.nextMrnNumber()).thenReturn(42L);
    when(patientRepository.save(any(Patient.class))).thenAnswer(inv -> inv.getArgument(0));

    PatientResponse response = service.register(registerRequest());

    assertThat(response.mrn()).isEqualTo("MRN-000042");
    assertThat(response.phone()).isEqualTo("+254712345678");
    assertThat(response.fullName()).isEqualTo("Jane Wanjiku");
    assertThat(response.age()).isEqualTo(26);
    verify(eventPublisher).publish(any(PatientRegistered.class));
  }

  // ---------- lookups ----------

  @Test
  void getByMrn_unknownNumber_throwsNotFound() {
    when(patientRepository.findByMrn("MRN-999999")).thenReturn(Optional.empty());

    assertThatThrownBy(() -> service.getByMrn("MRN-999999")).isInstanceOf(NotFoundException.class);
  }

  @Test
  void list_withoutSearchText_returnsEveryone() {
    Pageable pageable = PageRequest.of(0, 20);
    when(patientRepository.findAll(pageable)).thenReturn(new PageImpl<>(List.of(patient(1))));

    Page<PatientResponse> page = service.list("  ", pageable);

    assertThat(page.getContent()).hasSize(1);
    verify(patientRepository, never()).search(any(), any());
  }

  @Test
  void list_withSearchText_searchesWithTheTrimmedText() {
    Pageable pageable = PageRequest.of(0, 20);
    when(patientRepository.search("jane", pageable))
        .thenReturn(new PageImpl<>(List.of(patient(1))));

    Page<PatientResponse> page = service.list(" jane ", pageable);

    assertThat(page.getContent()).hasSize(1);
    verify(patientRepository, never()).findAll(any(Pageable.class));
  }

  // ---------- update ----------

  @Test
  void update_phoneUsedByAnotherPatient_throwsConflict() {
    when(patientRepository.findById(1)).thenReturn(Optional.of(patient(1)));
    when(patientRepository.existsByPhoneAndIdNot("+254722222222", 1)).thenReturn(true);

    UpdatePatientRequest request =
        new UpdatePatientRequest(
            "Jane Wanjiku", LocalDate.of(2000, 3, 10), Gender.FEMALE, "0722222222", "Mother");

    assertThatThrownBy(() -> service.update(1, request)).isInstanceOf(ConflictException.class);
  }

  @Test
  void update_validRequest_changesTheDemographicsButNotMrnOrNationalId() {
    Patient existing = patient(1);
    when(patientRepository.findById(1)).thenReturn(Optional.of(existing));

    UpdatePatientRequest request =
        new UpdatePatientRequest(
            "Jane W. Kamau", LocalDate.of(2000, 3, 10), Gender.FEMALE, "0722222222", "Brother");

    PatientResponse response = service.update(1, request);

    assertThat(response.fullName()).isEqualTo("Jane W. Kamau");
    assertThat(response.phone()).isEqualTo("+254722222222");
    assertThat(existing.getMrn()).isEqualTo("MRN-000001");
    assertThat(existing.getNationalId()).isEqualTo("12345678");
  }
}
