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
    @Mock com.horsetrack.equinecare.modules.inventory.service.StockLedgerService ledger;
    @Mock ProtocolPhaseBilling billing;
    @Mock TreatmentProtocolMapper mapper;
    @Mock com.horsetrack.equinecare.modules.auth.repository.UserRepository users;
    @Mock com.horsetrack.equinecare.modules.audit.service.AuditTrail audit;
    @Mock com.horsetrack.equinecare.modules.notification.service.AppNotificationService notifications;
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

    @Test void doctorCanReplaceShortSupplementWithoutChangingOriginalOrOtherPhaseMedicine() {
        protocol.setState("IN_TREATMENT");
        var oldMedicine = com.horsetrack.equinecare.modules.inventory.entity.InventoryItem.builder()
                .itemId(4).itemName("Old medicine").category("MEDICINE").unit("chai").build();
        var replacement = com.horsetrack.equinecare.modules.inventory.entity.InventoryItem.builder()
                .itemId(5).itemName("Replacement").category("MEDICINE").unit("chai").build();
        protocol.getPhases().getFirst().addItem(ProtocolItem.builder().item(oldMedicine).quantity(7d).dosage("Liều gốc").build());
        protocol.getPhases().get(1).addItem(ProtocolItem.builder().item(oldMedicine).quantity(9d).build());
        var hold = com.horsetrack.equinecare.modules.inventory.entity.StockHold.builder().holdId(91)
                .protocolId(7).item(oldMedicine).qtyNeeded(2d).qtyHeld(0d).status("SHORT").build();
        when(holds.findById(91)).thenReturn(Optional.of(hold));
        when(notes.findByProtocol_ProtocolIdOrderByWrittenAtAsc(7)).thenReturn(List.of(
                ProtocolProgressNote.builder().content("SUPPLEMENT_REQUEST:91:1").build()));
        when(billing.dispensedPhases(protocol)).thenReturn(Set.of(1));
        when(items.findById(5)).thenReturn(Optional.of(replacement));
        when(holds.save(any())).thenAnswer(inv -> {
            var saved = (com.horsetrack.equinecare.modules.inventory.entity.StockHold) inv.getArgument(0);
            if (saved.getHoldId() == null) saved.setHoldId(92);
            return saved;
        });
        var vet = com.horsetrack.equinecare.modules.auth.entity.User.builder().username("vet").build();
        when(users.findByUsername("vet")).thenReturn(Optional.of(vet));
        var request = new ProtocolItemAddRequestDTO();
        request.setPhaseNo(1); request.setItemId(5); request.setQuantity(3d);
        request.setDosage("Liều mới"); request.setReason("Đổi thuốc do kho thiếu");
        org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken("vet", null));
        try { service.reviseSupplement(7, 91, request); }
        finally { org.springframework.security.core.context.SecurityContextHolder.clearContext(); }
        assertThat(hold.getStatus()).isEqualTo("RELEASED");
        assertThat(protocol.getPhases().getFirst().getItems()).anySatisfy(line -> {
            assertThat(line.getItem()).isSameAs(oldMedicine);
            assertThat(line.getQuantity()).isEqualTo(5d);
            assertThat(line.getDosage()).isEqualTo("Liều gốc");
        }).anySatisfy(line -> {
            assertThat(line.getItem()).isSameAs(replacement);
            assertThat(line.getQuantity()).isEqualTo(3d);
            assertThat(line.getDosage()).isEqualTo("Liều mới");
        });
        assertThat(protocol.getPhases().get(1).getItems().getFirst().getQuantity()).isEqualTo(9d);
        verify(holds).save(argThat(h -> h.getHoldId().equals(92) && "PENDING_REVIEW".equals(h.getStatus())));
        verify(notifications).pushAll(any(), eq("PROTOCOL_SUPPLEMENT_REQUEST"), anyString(), contains("Replacement"), anyString());
        verify(billing, never()).issueSupplementInvoice(any(), any(), any(), any(), anyString());
    }

    @Test void doctorCannotReviseApprovedIssuedOrAnotherProtocolsSupplement() {
        var hold = com.horsetrack.equinecare.modules.inventory.entity.StockHold.builder().holdId(91).protocolId(7).build();
        when(holds.findById(91)).thenReturn(Optional.of(hold));
        for (String status : List.of("HELD", "ISSUED", "RELEASED")) {
            hold.setStatus(status);
            assertThatIllegalArgumentException().isThrownBy(() -> service.reviseSupplement(7, 91, new ProtocolItemAddRequestDTO()));
        }
        hold.setStatus("PENDING_REVIEW"); hold.setProtocolId(99);
        assertThatIllegalArgumentException().isThrownBy(() -> service.reviseSupplement(7, 91, new ProtocolItemAddRequestDTO()));
        verify(holds, never()).save(any());
        verifyNoInteractions(ledger);
    }

    @Test void progressNoteCannotImitateTheDispensingRecord() {
        protocol.setState("IN_TREATMENT");
        assertThatIllegalArgumentException().isThrownBy(() -> service.addProgressNote(7, text("Đã cấp thuốc giai đoạn 2")));
        verify(notes, never()).save(any());
    }

    @Test void supplementRequestNotifiesWarehouseWithoutCreatingAnInvoice() {
        protocol.setState("IN_TREATMENT");
        when(billing.dispensedPhases(protocol)).thenReturn(Set.of(1));
        when(items.findById(4)).thenReturn(Optional.of(com.horsetrack.equinecare.modules.inventory.entity.InventoryItem.builder()
                .itemId(4).itemName("Meloxicam").category("MEDICINE").unit("chai").build()));
        var vet = com.horsetrack.equinecare.modules.auth.entity.User.builder().username("vet").fullName("Bác sĩ").build();
        var warehouse = com.horsetrack.equinecare.modules.auth.entity.User.builder().userId(8).roleName("Warehouse Manager").build();
        when(users.findByUsername("vet")).thenReturn(Optional.of(vet));
        when(users.findByRoleNameInAndIsActiveTrue(List.of("Warehouse Manager"))).thenReturn(List.of(warehouse));
        when(holds.save(any())).thenAnswer(inv -> {
            var h = (com.horsetrack.equinecare.modules.inventory.entity.StockHold) inv.getArgument(0);
            h.setHoldId(91); return h;
        });
        var request = new ProtocolItemAddRequestDTO();
        request.setPhaseNo(1); request.setItemId(4); request.setQuantity(2d); request.setReason("Cần thêm thuốc");
        org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken("vet", null));
        try {
            service.addItemDuringTreatment(7, request);
        } finally {
            org.springframework.security.core.context.SecurityContextHolder.clearContext();
        }
        verify(notifications).pushAll(eq(List.of(warehouse)), eq("PROTOCOL_SUPPLEMENT_REQUEST"), anyString(), contains("Meloxicam"), anyString());
        verify(billing, never()).issueSupplementInvoice(any(), any(), any(), any(), anyString());
    }
}
