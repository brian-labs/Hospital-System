package com.hospital_system.finance.service;

import com.hospital_system.common.exception.BusinessRuleException;
import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.finance.dto.InvoiceStatementResponse;
import com.hospital_system.finance.dto.PaymentMethodResponse;
import com.hospital_system.finance.dto.PaymentRequest;
import com.hospital_system.finance.dto.PaymentResponse;
import com.hospital_system.finance.entity.Invoice;
import com.hospital_system.finance.entity.InvoiceState;
import com.hospital_system.finance.entity.InvoiceStatus;
import com.hospital_system.finance.entity.Payment;
import com.hospital_system.finance.entity.PaymentMethod;
import com.hospital_system.finance.repository.InvoiceRepository;
import com.hospital_system.finance.repository.InvoiceStatusRepository;
import com.hospital_system.finance.repository.PaymentMethodRepository;
import com.hospital_system.finance.repository.PaymentRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PaymentService {

  private final PaymentRepository paymentRepository;
  private final PaymentMethodRepository methodRepository;
  private final InvoiceRepository invoiceRepository;
  private final InvoiceStatusRepository statusRepository;
  private final Clock clock;

  public PaymentService(
      PaymentRepository paymentRepository,
      PaymentMethodRepository methodRepository,
      InvoiceRepository invoiceRepository,
      InvoiceStatusRepository statusRepository,
      Clock clock) {
    this.paymentRepository = paymentRepository;
    this.methodRepository = methodRepository;
    this.invoiceRepository = invoiceRepository;
    this.statusRepository = statusRepository;
    this.clock = clock;
  }

  @Transactional
  public PaymentResponse pay(Integer invoiceId, PaymentRequest request) {
    Invoice invoice =
        invoiceRepository
            .findByIdForUpdate(invoiceId)
            .orElseThrow(() -> new NotFoundException("Invoice", invoiceId));

    InvoiceState state = invoice.getState();
    if (state == InvoiceState.CANCELLED) {
      throw new BusinessRuleException("A cancelled invoice cannot be paid");
    }
    if (state == InvoiceState.PAID) {
      throw new BusinessRuleException("This invoice is already fully paid");
    }

    PaymentMethod method =
        methodRepository
            .findById(request.paymentMethodId())
            .orElseThrow(() -> new NotFoundException("Payment method", request.paymentMethodId()));

    String reference =
        request.transactionReference() == null || request.transactionReference().isBlank()
            ? null
            : request.transactionReference().trim();
    if (reference == null && method.requiresReference()) {
      throw new BusinessRuleException(
          "A transaction reference is required for " + method.getMethodName());
    }
    if (reference != null && paymentRepository.existsByTransactionReference(reference)) {
      throw new ConflictException("This transaction reference has already been used");
    }

    BigDecimal amount = request.amount().setScale(2, RoundingMode.HALF_UP);
    BigDecimal paidBefore = orZero(paymentRepository.sumPaid(invoiceId));
    BigDecimal balanceBefore = invoice.getNetAmount().subtract(paidBefore);
    if (amount.compareTo(balanceBefore) > 0) {
      throw new BusinessRuleException(
          "The payment is more than the outstanding balance of " + balanceBefore);
    }

    Payment saved =
        paymentRepository.save(
            new Payment(invoiceId, Instant.now(clock), amount, method, reference));

    BigDecimal balanceAfter = balanceBefore.subtract(amount);
    InvoiceState newState =
        balanceAfter.signum() == 0 ? InvoiceState.PAID : InvoiceState.PARTIALLY_PAID;
    invoice.changeStatus(statusOf(newState));

    return PaymentResponse.from(saved, newState, balanceAfter);
  }

  @Transactional(readOnly = true)
  public InvoiceStatementResponse statement(Integer invoiceId) {
    Invoice invoice =
        invoiceRepository
            .findById(invoiceId)
            .orElseThrow(() -> new NotFoundException("Invoice", invoiceId));
    List<Payment> payments = paymentRepository.findByInvoiceIdOrderByPaymentDateAsc(invoiceId);

    BigDecimal paid =
        payments.stream()
            .map(Payment::getAmountPaid)
            .reduce(BigDecimal.ZERO.setScale(2), BigDecimal::add);
    BigDecimal balance = invoice.getNetAmount().subtract(paid);
    InvoiceState state = invoice.getState();

    return new InvoiceStatementResponse(
        invoiceId,
        invoice.getPatientId(),
        invoice.getNetAmount(),
        paid,
        balance,
        state,
        payments.stream().map(p -> PaymentResponse.from(p, state, balance)).toList());
  }

  @Transactional(readOnly = true)
  public List<PaymentMethodResponse> methods() {
    return methodRepository.findAll().stream().map(PaymentMethodResponse::from).toList();
  }

  private static BigDecimal orZero(BigDecimal value) {
    return value == null ? BigDecimal.ZERO.setScale(2) : value;
  }

  private InvoiceStatus statusOf(InvoiceState state) {
    return statusRepository
        .findByStatusName(state.name())
        .orElseThrow(() -> new NotFoundException("InvoiceStatus", state.name()));
  }
}
