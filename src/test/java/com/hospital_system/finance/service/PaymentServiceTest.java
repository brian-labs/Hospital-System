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
import com.hospital_system.finance.dto.InvoiceStatementResponse;
import com.hospital_system.finance.dto.PaymentRequest;
import com.hospital_system.finance.dto.PaymentResponse;
import com.hospital_system.finance.entity.Invoice;
import com.hospital_system.finance.entity.InvoiceItem;
import com.hospital_system.finance.entity.InvoiceState;
import com.hospital_system.finance.entity.InvoiceStatus;
import com.hospital_system.finance.entity.Payment;
import com.hospital_system.finance.entity.PaymentMethod;
import com.hospital_system.finance.repository.InvoiceRepository;
import com.hospital_system.finance.repository.InvoiceStatusRepository;
import com.hospital_system.finance.repository.PaymentMethodRepository;
import com.hospital_system.finance.repository.PaymentRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

  @Mock PaymentRepository paymentRepository;
  @Mock PaymentMethodRepository methodRepository;
  @Mock InvoiceRepository invoiceRepository;
  @Mock InvoiceStatusRepository statusRepository;

  private final Clock clock = Clock.fixed(Instant.parse("2026-12-09T08:00:00Z"), ZoneOffset.UTC);
  private PaymentService service;

  @BeforeEach
  void setUp() {
    service =
        new PaymentService(
            paymentRepository, methodRepository, invoiceRepository, statusRepository, clock);
  }

  private static Invoice invoice(InvoiceState state) {
    return new Invoice(
        1,
        null,
        Instant.parse("2026-12-09T07:00:00Z"),
        new BigDecimal("0.00"),
        new InvoiceStatus(state.name()),
        List.of(new InvoiceItem(null, "Consultation", 1, new BigDecimal("2500.00"))));
  }

  private static PaymentRequest request(String amount, int methodId, String reference) {
    return new PaymentRequest(new BigDecimal(amount), methodId, reference);
  }

  private void invoiceExists(InvoiceState state) {
    when(invoiceRepository.findByIdForUpdate(9)).thenReturn(Optional.of(invoice(state)));
  }

  private void methodExists(int id, String name) {
    when(methodRepository.findById(id)).thenReturn(Optional.of(new PaymentMethod(name)));
  }

  @Test
  void pay_unknownInvoice_throwsNotFound() {
    when(invoiceRepository.findByIdForUpdate(9)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> service.pay(9, request("100.00", 1, null)))
        .isInstanceOf(NotFoundException.class);
  }

  @Test
  void pay_cancelledInvoice_isRejected() {
    invoiceExists(InvoiceState.CANCELLED);

    assertThatThrownBy(() -> service.pay(9, request("100.00", 1, null)))
        .isInstanceOf(BusinessRuleException.class);

    verify(paymentRepository, never()).save(any(Payment.class));
  }

  @Test
  void pay_alreadyPaidInvoice_isRejected() {
    invoiceExists(InvoiceState.PAID);

    assertThatThrownBy(() -> service.pay(9, request("100.00", 1, null)))
        .isInstanceOf(BusinessRuleException.class);
  }

  @Test
  void pay_unknownMethod_throwsNotFound() {
    invoiceExists(InvoiceState.UNPAID);
    when(methodRepository.findById(99)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> service.pay(9, request("100.00", 99, null)))
        .isInstanceOf(NotFoundException.class);
  }

  @Test
  void pay_mpesaWithoutAReference_isRejected() {
    invoiceExists(InvoiceState.UNPAID);
    methodExists(2, "MPESA");

    assertThatThrownBy(() -> service.pay(9, request("100.00", 2, "  ")))
        .isInstanceOf(BusinessRuleException.class);

    verify(paymentRepository, never()).save(any(Payment.class));
  }

  @Test
  void pay_aReferenceThatWasAlreadyUsed_throwsConflict() {
    invoiceExists(InvoiceState.UNPAID);
    methodExists(2, "MPESA");
    when(paymentRepository.existsByTransactionReference("QWE123ABC")).thenReturn(true);

    assertThatThrownBy(() -> service.pay(9, request("100.00", 2, "QWE123ABC")))
        .isInstanceOf(ConflictException.class);

    verify(paymentRepository, never()).save(any(Payment.class));
  }

  @Test
  void pay_moreThanTheBalance_isRejected() {
    invoiceExists(InvoiceState.PARTIALLY_PAID);
    methodExists(1, "CASH");
    when(paymentRepository.sumPaid(9)).thenReturn(new BigDecimal("2000.00"));

    assertThatThrownBy(() -> service.pay(9, request("600.00", 1, null)))
        .isInstanceOf(BusinessRuleException.class);

    verify(paymentRepository, never()).save(any(Payment.class));
  }

  @Test
  void pay_partOfTheBalanceInCash_marksTheInvoicePartiallyPaid() {
    invoiceExists(InvoiceState.UNPAID);
    methodExists(1, "CASH");
    when(paymentRepository.sumPaid(9)).thenReturn(null);
    when(paymentRepository.save(any(Payment.class))).thenAnswer(inv -> inv.getArgument(0));
    when(statusRepository.findByStatusName("PARTIALLY_PAID"))
        .thenReturn(Optional.of(new InvoiceStatus("PARTIALLY_PAID")));

    PaymentResponse response = service.pay(9, request("1000.00", 1, null));

    assertThat(response.invoiceStatus()).isEqualTo(InvoiceState.PARTIALLY_PAID);
    assertThat(response.balance()).isEqualByComparingTo("1500.00");
    assertThat(response.paymentMethod()).isEqualTo("CASH");
  }

  @Test
  void pay_theExactBalanceByMpesa_marksTheInvoicePaid() {
    invoiceExists(InvoiceState.PARTIALLY_PAID);
    methodExists(2, "MPESA");
    when(paymentRepository.sumPaid(9)).thenReturn(new BigDecimal("1000.00"));
    when(paymentRepository.save(any(Payment.class))).thenAnswer(inv -> inv.getArgument(0));
    when(statusRepository.findByStatusName("PAID"))
        .thenReturn(Optional.of(new InvoiceStatus("PAID")));

    PaymentResponse response = service.pay(9, request("1500.00", 2, " QWE123ABC "));

    assertThat(response.invoiceStatus()).isEqualTo(InvoiceState.PAID);
    assertThat(response.balance()).isEqualByComparingTo("0.00");
    assertThat(response.transactionReference()).isEqualTo("QWE123ABC");
  }

  @Test
  void statement_sumsThePaymentsAndShowsTheBalance() {
    when(invoiceRepository.findById(9))
        .thenReturn(Optional.of(invoice(InvoiceState.PARTIALLY_PAID)));
    PaymentMethod cash = new PaymentMethod("CASH");
    when(paymentRepository.findByInvoiceIdOrderByPaymentDateAsc(9))
        .thenReturn(
            List.of(
                new Payment(
                    9,
                    Instant.parse("2026-12-09T07:10:00Z"),
                    new BigDecimal("1000.00"),
                    cash,
                    null),
                new Payment(
                    9,
                    Instant.parse("2026-12-09T07:20:00Z"),
                    new BigDecimal("500.00"),
                    cash,
                    null)));

    InvoiceStatementResponse statement = service.statement(9);

    assertThat(statement.amountPaid()).isEqualByComparingTo("1500.00");
    assertThat(statement.balance()).isEqualByComparingTo("1000.00");
    assertThat(statement.payments()).hasSize(2);
  }
}
