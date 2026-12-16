package com.hospital_system.finance.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.hospital_system.common.exception.BusinessRuleException;
import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.finance.dto.CreateInvoiceRequest;
import com.hospital_system.finance.dto.InvoiceItemRequest;
import com.hospital_system.finance.dto.InvoiceResponse;
import com.hospital_system.finance.dto.InvoiceSummaryResponse;
import com.hospital_system.finance.entity.BillableService;
import com.hospital_system.finance.entity.Invoice;
import com.hospital_system.finance.entity.InvoiceState;
import com.hospital_system.finance.entity.InvoiceStatus;
import com.hospital_system.finance.repository.BillableServiceRepository;
import com.hospital_system.finance.repository.InvoiceRepository;
import com.hospital_system.finance.repository.InvoiceStatusRepository;
import com.hospital_system.hr.dto.DoctorResponse;
import com.hospital_system.hr.entity.StaffStatus;
import com.hospital_system.hr.service.DoctorService;
import com.hospital_system.outpatient.dto.AppointmentResponse;
import com.hospital_system.outpatient.entity.AppointmentState;
import com.hospital_system.outpatient.service.AppointmentService;
import com.hospital_system.patient.dto.PatientResponse;
import com.hospital_system.patient.entity.Gender;
import com.hospital_system.patient.service.PatientService;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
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
class InvoiceServiceTest {

  @Mock InvoiceRepository invoiceRepository;
  @Mock InvoiceStatusRepository statusRepository;
  @Mock BillableServiceRepository serviceRepository;
  @Mock PatientService patientService;
  @Mock AppointmentService appointmentService;
  @Mock DoctorService doctorService;

  private final Clock clock = Clock.fixed(Instant.parse("2026-12-09T08:00:00Z"), ZoneOffset.UTC);
  private InvoiceService service;

  @BeforeEach
  void setUp() {
    service =
        new InvoiceService(
            invoiceRepository,
            statusRepository,
            serviceRepository,
            patientService,
            appointmentService,
            doctorService,
            clock);
  }

  private static AppointmentResponse appointment(AppointmentState state) {
    return new AppointmentResponse(
        5,
        1,
        2,
        LocalDate.of(2026, 12, 9),
        LocalTime.of(10, 0),
        state,
        null,
        null,
        null,
        null,
        null);
  }

  private static DoctorResponse doctor() {
    return new DoctorResponse(
        2,
        20,
        "EMP-0002",
        "Mary Otieno",
        "Cardiology",
        new BigDecimal("2500.00"),
        StaffStatus.ACTIVE);
  }

  private void unpaidStatusExists() {
    when(statusRepository.findByStatusName("UNPAID"))
        .thenReturn(Optional.of(new InvoiceStatus("UNPAID")));
  }

  // ---------- custom invoices ----------

  @Test
  void create_discountLargerThanTheTotal_isRejected() {
    CreateInvoiceRequest request =
        new CreateInvoiceRequest(
            1,
            List.of(new InvoiceItemRequest(null, "Bandage", 1, new BigDecimal("100.00"))),
            new BigDecimal("150.00"));

    assertThatThrownBy(() -> service.create(request)).isInstanceOf(BusinessRuleException.class);

    verify(invoiceRepository, never()).save(any(Invoice.class));
  }

  @Test
  void create_customItemWithoutAPrice_isRejected() {
    CreateInvoiceRequest request =
        new CreateInvoiceRequest(
            1, List.of(new InvoiceItemRequest(null, "Bandage", 1, null)), null);

    assertThatThrownBy(() -> service.create(request)).isInstanceOf(BusinessRuleException.class);
  }

  @Test
  void create_catalogItem_usesTheCatalogPriceNotTheClientsAndComputesTotals() {
    BillableService xray =
        new BillableService("Chest X-Ray", "Radiology", new BigDecimal("1500.00"));
    ReflectionTestUtils.setField(xray, "id", 7);
    when(serviceRepository.findById(7)).thenReturn(Optional.of(xray));
    unpaidStatusExists();
    when(invoiceRepository.save(any(Invoice.class))).thenAnswer(inv -> inv.getArgument(0));

    CreateInvoiceRequest request =
        new CreateInvoiceRequest(
            1,
            List.of(new InvoiceItemRequest(7, null, 2, new BigDecimal("1.00"))),
            new BigDecimal("500.00"));

    InvoiceResponse response = service.create(request);

    assertThat(response.items()).hasSize(1);
    assertThat(response.items().get(0).description()).isEqualTo("Chest X-Ray");
    assertThat(response.items().get(0).unitPrice()).isEqualByComparingTo("1500.00");
    assertThat(response.totalAmount()).isEqualByComparingTo("3000.00");
    assertThat(response.discountAmount()).isEqualByComparingTo("500.00");
    assertThat(response.netAmount()).isEqualByComparingTo("2500.00");
    assertThat(response.status()).isEqualTo(InvoiceState.UNPAID);
  }

  // ---------- billing a consultation ----------

  @Test
  void fromAppointment_notCompleted_isRejected() {
    when(appointmentService.get(5)).thenReturn(appointment(AppointmentState.CHECKED_IN));

    assertThatThrownBy(() -> service.createFromAppointment(5))
        .isInstanceOf(BusinessRuleException.class);

    verify(invoiceRepository, never()).save(any(Invoice.class));
  }

  @Test
  void fromAppointment_alreadyBilled_throwsConflict() {
    when(appointmentService.get(5)).thenReturn(appointment(AppointmentState.COMPLETED));
    when(invoiceRepository.existsByAppointmentId(5)).thenReturn(true);

    assertThatThrownBy(() -> service.createFromAppointment(5))
        .isInstanceOf(ConflictException.class);

    verify(invoiceRepository, never()).save(any(Invoice.class));
  }

  @Test
  void fromAppointment_completed_billsTheDoctorsConsultationFee() {
    when(appointmentService.get(5)).thenReturn(appointment(AppointmentState.COMPLETED));
    when(doctorService.get(2)).thenReturn(doctor());
    unpaidStatusExists();
    when(invoiceRepository.save(any(Invoice.class))).thenAnswer(inv -> inv.getArgument(0));

    InvoiceResponse response = service.createFromAppointment(5);

    assertThat(response.appointmentId()).isEqualTo(5);
    assertThat(response.patientId()).isEqualTo(1);
    assertThat(response.items().get(0).description())
        .contains("Mary Otieno")
        .contains("Cardiology");
    assertThat(response.netAmount()).isEqualByComparingTo("2500.00");
  }

  // ---------- cancelling ----------

  @Test
  void cancel_anInvoiceThatHasPayments_isRejected() {
    Invoice partlyPaid =
        new Invoice(
            1,
            null,
            Instant.now(clock),
            new BigDecimal("0.00"),
            new InvoiceStatus("PARTIALLY_PAID"),
            List.of(
                new com.hospital_system.finance.entity.InvoiceItem(
                    null, "Dressing", 1, new BigDecimal("300.00"))));
    when(invoiceRepository.findByIdForUpdate(9)).thenReturn(Optional.of(partlyPaid));

    assertThatThrownBy(() -> service.cancel(9)).isInstanceOf(BusinessRuleException.class);
  }

  // ---------- listing invoices ----------

  private Invoice unpaidInvoiceFor(Integer patientId) {
    return new Invoice(
        patientId,
        null,
        Instant.now(clock),
        new BigDecimal("0.00"),
        new InvoiceStatus("UNPAID"),
        List.of(
            new com.hospital_system.finance.entity.InvoiceItem(
                null, "Dressing", 1, new BigDecimal("300.00"))));
  }

  private static PatientResponse patient(Integer id, String mrn, String name) {
    return new PatientResponse(
        id,
        mrn,
        name,
        LocalDate.of(1990, 4, 12),
        36,
        Gender.FEMALE,
        "0712345678",
        "Jane Mwangi",
        "12345678",
        null);
  }

  @Test
  void list_withoutFilters_returnsEveryInvoiceWithThePatientsNameAndMrn() {
    Pageable pageable = PageRequest.of(0, 20);
    when(invoiceRepository.findAll(pageable))
        .thenReturn(new PageImpl<>(List.of(unpaidInvoiceFor(1)), pageable, 1));
    when(patientService.getAllById(any()))
        .thenReturn(Map.of(1, patient(1, "MRN-000001", "Wanjiru Mwangi")));

    Page<InvoiceSummaryResponse> result = service.list(null, null, pageable);

    assertThat(result.getContent()).hasSize(1);
    assertThat(result.getContent().get(0).patientName()).isEqualTo("Wanjiru Mwangi");
    assertThat(result.getContent().get(0).patientMrn()).isEqualTo("MRN-000001");
    assertThat(result.getContent().get(0).status()).isEqualTo(InvoiceState.UNPAID);
    verify(patientService, never()).get(any());
  }

  @Test
  void list_byStatus_asksTheRepositoryForThatStatusOnly() {
    Pageable pageable = PageRequest.of(0, 20);
    when(invoiceRepository.findByStatusStatusName("UNPAID", pageable))
        .thenReturn(new PageImpl<>(List.of(unpaidInvoiceFor(1)), pageable, 1));
    when(patientService.getAllById(any()))
        .thenReturn(Map.of(1, patient(1, "MRN-000001", "Wanjiru Mwangi")));

    Page<InvoiceSummaryResponse> result = service.list(null, InvoiceState.UNPAID, pageable);

    assertThat(result.getTotalElements()).isEqualTo(1);
    verify(invoiceRepository, never()).findAll(any(Pageable.class));
  }

  @Test
  void list_forAPatientThatDoesNotExist_isRejectedBeforeAnyQuery() {
    Pageable pageable = PageRequest.of(0, 20);
    when(patientService.get(99)).thenThrow(new NotFoundException("Patient", 99));

    assertThatThrownBy(() -> service.list(99, null, pageable))
        .isInstanceOf(NotFoundException.class);

    verify(invoiceRepository, never()).findByPatientId(any(), any());
  }
}
