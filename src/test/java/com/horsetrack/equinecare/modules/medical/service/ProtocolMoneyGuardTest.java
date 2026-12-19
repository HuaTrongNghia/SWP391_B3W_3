package com.horsetrack.equinecare.modules.medical.service;

import com.horsetrack.equinecare.modules.finance.service.ProtocolPhaseBilling;
import com.horsetrack.equinecare.modules.inventory.repository.*;
import com.horsetrack.equinecare.modules.inventory.service.ProtocolStockService;
import com.horsetrack.equinecare.modules.medical.dto.*;
import com.horsetrack.equinecare.modules.medical.entity.*;
import com.horsetrack.equinecare.modules.medical.repository.*;
import org.junit.jupiter.api.*;
import org.mockito.*;

import java.time.LocalDate;
import java.util.*;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ProtocolMoneyGuardTest {
    @Mock TreatmentProtocolRepository protocols;
    @Mock ProtocolProgressNoteRepository notes;
    @Mock InventoryItemRepository items;
    @Mock StockHoldRepository holds;
    @Mock ProtocolStockService stock;
    @Mock ProtocolPhaseBilling billing;
    @Mock TreatmentProtocolMapper mapper;
    @Mock com.horsetrack.equinecare.modules.auth.repository.UserRepository users;
    @Mock com.horsetrack.equinecare.modules.audit.service.AuditTrail audit;
    @InjectMocks MedicalManagementService service;
    AutoCloseable mocks;
    final TreatmentProtocol protocol = TreatmentProtocol.builder().protocolId(7).protocolCode("PD-0007").state("ON_HOLD_PAYMENT").build();

    @BeforeEach void setUp() {
        mocks = MockitoAnnotations.openMocks(this);
        for (int no = 1; no <= 2; no++) {
            protocol.addPhase(ProtocolPhase.builder().phaseNo(no).phaseName("GĐ " + no).startDate(LocalDate.now()).durationDays(5).build());
        }
        when(protocols.findByIdForUpdate(7)).thenReturn(Optional.of(protocol));
    }
    @AfterEach void tearDown() throws Exception { mocks.close(); }

    private static ProtocolTextRequestDTO text(String content) {
        var dto = new ProtocolTextRequestDTO();
        dto.setContent(content);
        return dto;
    }

    @Test void cannotCancelOnceAPhaseWasDispensedEvenIfTheSharedHoldIsStillHeld() {
        when(billing.dispensedPhases(protocol)).thenReturn(Set.of(1));
        for (String state : List.of("ON_HOLD_PAYMENT", "VET_CONFIRMED")) {
            protocol.setState(state);
            assertThatIllegalArgumentException().isThrownBy(() -> service.cancel(7, text("Đổi ý")));
        }
        verify(billing, never()).refundPaidPhaseInvoices(any(), anyString());
        verify(stock, never()).releaseHolds(anyInt(), anyString());
    }

    @Test void undispensedProtocolCanStillBeCancelledAndRefunded() {
        protocol.setState("VET_CONFIRMED");
        service.cancel(7, text("Đổi ý"));
        verify(billing).refundPaidPhaseInvoices(protocol, "Đổi ý");
        assertThat(protocol.getState()).isEqualTo("CANCELLED");
    }

    @Test void paidProtocolIsNeitherReplacedNorRefunded() {
        protocol.setState("STOCK_AVAILABLE");
        protocol.setHorse(com.horsetrack.equinecare.modules.horse.entity.Horse.builder().horseId(3).build());
        when(billing.hasPaidPhaseInvoice(protocol)).thenReturn(true);
        assertThatIllegalArgumentException().isThrownBy(() -> service.createNewVersion(7, ProtocolCreateRequestDTO.builder().horseId(3).build()))
                .withMessageContaining("Bổ sung thuốc");
        assertThat(protocol.getState()).isEqualTo("STOCK_AVAILABLE");
        verify(billing, never()).refundPaidPhaseInvoices(any(), anyString());
        verify(stock, never()).releaseHolds(anyInt(), anyString());
    }

    @Test void medicineCannotBeAddedToAPhaseNotDispensedYet() {
        protocol.setState("IN_TREATMENT");
        when(billing.dispensedPhases(protocol)).thenReturn(Set.of(1));
        var request = new ProtocolItemAddRequestDTO();
        request.setPhaseNo(2); request.setItemId(4); request.setQuantity(2d); request.setReason("Cần thêm");
        assertThatIllegalArgumentException().isThrownBy(() -> service.addItemDuringTreatment(7, request)).withMessageContaining("chưa được kho cấp thuốc");
        verify(holds, never()).save(any());
    }

    @Test void supplementHoldRecordsWhoAskedBecauseTheColumnIsRequired() {
        protocol.setState("IN_TREATMENT");
        when(billing.dispensedPhases(protocol)).thenReturn(Set.of(1));
        when(items.findById(4)).thenReturn(Optional.of(com.horsetrack.equinecare.modules.inventory.entity.InventoryItem.builder()
                .itemId(4).itemName("Meloxicam").category("MEDICINE").unit("chai").build()));
        var vet = com.horsetrack.equinecare.modules.auth.entity.User.builder().username("vet").build();
        when(users.findByUsername("vet")).thenReturn(Optional.of(vet));
        var request = new ProtocolItemAddRequestDTO();
        request.setPhaseNo(1); request.setItemId(4); request.setQuantity(2d); request.setReason("Cần thêm");
        org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken("vet", null));
        try {
            service.addItemDuringTreatment(7, request);
        } finally {
            org.springframework.security.core.context.SecurityContextHolder.clearContext();
        }
        verify(holds).save(argThat(h -> h.getCheckedBy() == vet && "PENDING_REVIEW".equals(h.getStatus())));
    }

    @Test void progressNoteCannotImitateTheDispensingRecord() {
        protocol.setState("IN_TREATMENT");
        assertThatIllegalArgumentException().isThrownBy(() -> service.addProgressNote(7, text("Đã cấp thuốc giai đoạn 2")));
        verify(notes, never()).save(any());
    }
}
