package com.horsetrack.equinecare.modules.finance.service;

import com.horsetrack.equinecare.modules.auth.entity.*;
import com.horsetrack.equinecare.modules.auth.repository.HorseOwnerProfileRepository;
import com.horsetrack.equinecare.modules.finance.entity.*;
import com.horsetrack.equinecare.modules.finance.repository.*;
import org.junit.jupiter.api.*;
import org.mockito.*;

import java.math.BigDecimal;
import java.time.*;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;

class ReactivationFeeTest {
    @Mock InvoiceRepository invoices;
    @Mock PaymentTransactionRepository transactions;
    @Mock HorseOwnerProfileRepository profiles;
    @Mock BillingPolicy policy;
    @InjectMocks InvoiceService service;
    AutoCloseable mocks;
    final BigDecimal fee = new BigDecimal("3000000");
    final User owner = User.builder().userId(5).build();
    final HorseOwnerProfile profile = HorseOwnerProfile.builder().userId(5).serviceStatus("SUSPENDED").suspendedSince(LocalDate.now().minusDays(2)).build();
    final Invoice second = Invoice.builder().invoiceId(2).owner(owner).paymentStatus(Invoice.UNPAID).dueDate(LocalDate.now()).build();

    @BeforeEach void setUp() {
        mocks = MockitoAnnotations.openMocks(this);
        when(policy.getReactivationFee()).thenReturn(fee);
        when(profiles.findById(5)).thenReturn(Optional.of(profile));
        when(invoices.findByOwner_UserIdAndPaymentStatusInOrderByDueDateAsc(eq(5), anyCollection())).thenReturn(List.of(second));
    }
    @AfterEach void tearDown() throws Exception { mocks.close(); }

    private void paid(LocalDateTime at) {
        when(transactions.findByInvoice_Owner_UserIdAndPaymentStatus(5, PaymentTransaction.VERIFIED)).thenReturn(List.of(
                PaymentTransaction.builder().notes(InvoiceService.REACTIVATION_FEE_NOTE + ". VNPay xác nhận").verifiedAt(at).build()));
    }

    @Test void chargedOnceWhileSuspended() {
        assertThat(service.reactivationFee(second, profile)).isEqualTo(fee);
        assertThat(service.paymentNote(second, "x")).startsWith(InvoiceService.REACTIVATION_FEE_NOTE);
        paid(LocalDateTime.now());
        assertThat(service.reactivationFee(second, profile)).isZero();
        assertThat(service.paymentNote(second, "x")).isEqualTo("x");
    }

    @Test void feePaidInAnEarlierSuspensionDoesNotCount() {
        paid(LocalDateTime.now().minusDays(40));
        assertThat(service.reactivationFee(second, profile)).isEqualTo(fee);
    }
}
