package com.hospital_system.finance.service;

import com.hospital_system.common.exception.BusinessRuleException;
import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.finance.dto.CreateInvoiceRequest;
import com.hospital_system.finance.dto.InvoiceItemRequest;
import com.hospital_system.finance.dto.InvoiceResponse;
import com.hospital_system.finance.dto.InvoiceSummaryResponse;
import com.hospital_system.finance.entity.BillableService;
import com.hospital_system.finance.entity.Invoice;
import com.hospital_system.finance.entity.InvoiceItem;
import com.hospital_system.finance.entity.InvoiceState;
import com.hospital_system.finance.entity.InvoiceStatus;
import com.hospital_system.finance.repository.BillableServiceRepository;
import com.hospital_system.finance.repository.InvoiceRepository;
import com.hospital_system.finance.repository.InvoiceStatusRepository;
import com.hospital_system.hr.dto.DoctorResponse;
import com.hospital_system.hr.service.DoctorService;
import com.hospital_system.outpatient.dto.AppointmentResponse;
import com.hospital_system.outpatient.entity.AppointmentState;
import com.hospital_system.outpatient.service.AppointmentService;
import com.hospital_system.patient.dto.PatientResponse;
import com.hospital_system.patient.service.PatientService;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InvoiceService {

  private final InvoiceRepository invoiceRepository;
  private final InvoiceStatusRepository statusRepository;
  private final BillableServiceRepository serviceRepository;
  private final PatientService patientService;
  private final AppointmentService appointmentService;
  private final DoctorService doctorService;
  private final Clock clock;

  public InvoiceService(
      InvoiceRepository invoiceRepository,
      InvoiceStatusRepository statusRepository,
      BillableServiceRepository serviceRepository,
      PatientService patientService,
      AppointmentService appointmentService,
      DoctorService doctorService,
      Clock clock) {
    this.invoiceRepository = invoiceRepository;
    this.statusRepository = statusRepository;
    this.serviceRepository = serviceRepository;
    this.patientService = patientService;
    this.appointmentService = appointmentService;
    this.doctorService = doctorService;
    this.clock = clock;
  }

  @Transactional
  public InvoiceResponse create(CreateInvoiceRequest request) {
    patientService.get(request.patientId());
    List<InvoiceItem> items = request.items().stream().map(this::toItem).toList();
    return InvoiceResponse.from(save(request.patientId(), null, items, request.discountAmount()));
  }

  @Transactional
  public InvoiceResponse createFromAppointment(Integer appointmentId) {
    AppointmentResponse appointment = appointmentService.get(appointmentId);
    if (appointment.status() != AppointmentState.COMPLETED) {
      throw new BusinessRuleException("Only a completed appointment can be billed");
    }
    if (invoiceRepository.existsByAppointmentId(appointmentId)) {
      throw new ConflictException("This appointment has already been billed");
    }

    DoctorResponse doctor = doctorService.get(appointment.doctorId());
    InvoiceItem consultation =
        new InvoiceItem(
            null,
            "Consultation - " + doctor.fullName() + " (" + doctor.speciality() + ")",
            1,
            doctor.consultationFee());
    return InvoiceResponse.from(
        save(appointment.patientId(), appointmentId, List.of(consultation), null));
  }

  @Transactional(readOnly = true)
  public InvoiceResponse get(Integer id) {
    Invoice invoice = findWithDetails(id);
    PatientResponse patient = patientService.get(invoice.getPatientId());
    return InvoiceResponse.from(invoice, patient.fullName(), patient.mrn());
  }

  @Transactional(readOnly = true)
  public Page<InvoiceSummaryResponse> list(
      Integer patientId, InvoiceState status, Pageable pageable) {
    if (patientId != null) {
      patientService.get(patientId);
    }

    Page<Invoice> page;
    if (patientId != null && status != null) {
      page =
          invoiceRepository.findByPatientIdAndStatusStatusName(patientId, status.name(), pageable);
    } else if (patientId != null) {
      page = invoiceRepository.findByPatientId(patientId, pageable);
    } else if (status != null) {
      page = invoiceRepository.findByStatusStatusName(status.name(), pageable);
    } else {
      page = invoiceRepository.findAll(pageable);
    }

    // one query for all the names on this page, so billing staff need no patient permission
    Map<Integer, PatientResponse> patients =
        patientService.getAllById(
            page.getContent().stream().map(Invoice::getPatientId).collect(Collectors.toSet()));
    return page.map(invoice -> {
      PatientResponse patient = patients.get(invoice.getPatientId());
      return InvoiceSummaryResponse.from(
          invoice,
          patient == null ? null : patient.fullName(),
          patient == null ? null : patient.mrn());
    });
  }

  @Transactional
  public InvoiceResponse cancel(Integer id) {
    Invoice invoice =
        invoiceRepository
            .findByIdForUpdate(id)
            .orElseThrow(() -> new NotFoundException("Invoice", id));
    if (invoice.getState() != InvoiceState.UNPAID) {
      throw new BusinessRuleException("Only an unpaid invoice can be cancelled");
    }
    invoice.changeStatus(statusOf(InvoiceState.CANCELLED));
    return InvoiceResponse.from(invoice);
  }

  private Invoice save(
      Integer patientId, Integer appointmentId, List<InvoiceItem> items, BigDecimal discountInput) {
    BigDecimal discount =
        discountInput == null
            ? BigDecimal.ZERO.setScale(2)
            : discountInput.setScale(2, RoundingMode.HALF_UP);
    if (discount.compareTo(Invoice.totalOf(items)) > 0) {
      throw new BusinessRuleException("The discount cannot be more than the invoice total");
    }
    return invoiceRepository.save(
        new Invoice(
            patientId,
            appointmentId,
            Instant.now(clock),
            discount,
            statusOf(InvoiceState.UNPAID),
            items));
  }

  private InvoiceItem toItem(InvoiceItemRequest request) {
    if (request.serviceId() != null) {
      BillableService service =
          serviceRepository
              .findById(request.serviceId())
              .orElseThrow(() -> new NotFoundException("Service", request.serviceId()));
      String description =
          request.description() == null || request.description().isBlank()
              ? service.getServiceName()
              : request.description().trim();
      return new InvoiceItem(
          service.getId(), description, request.quantity(), service.getUnitPrice());
    }
    if (request.description() == null
        || request.description().isBlank()
        || request.unitPrice() == null) {
      throw new BusinessRuleException(
          "An item without a service needs a description and a unit price");
    }
    return new InvoiceItem(
        null, request.description().trim(), request.quantity(), request.unitPrice());
  }

  private Invoice findWithDetails(Integer id) {
    return invoiceRepository
        .findWithDetailsById(id)
        .orElseThrow(() -> new NotFoundException("Invoice", id));
  }

  private InvoiceStatus statusOf(InvoiceState state) {
    return statusRepository
        .findByStatusName(state.name())
        .orElseThrow(() -> new NotFoundException("InvoiceStatus", state.name()));
  }
}
