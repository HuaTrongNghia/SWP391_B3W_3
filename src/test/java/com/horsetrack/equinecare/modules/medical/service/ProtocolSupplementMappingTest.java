package com.horsetrack.equinecare.modules.medical.service;

import com.horsetrack.equinecare.modules.auth.entity.User;
import com.horsetrack.equinecare.modules.horse.entity.Horse;
import com.horsetrack.equinecare.modules.inventory.entity.*;
import com.horsetrack.equinecare.modules.inventory.repository.StockHoldRepository;
import com.horsetrack.equinecare.modules.inventory.service.DispensingHistory;
import com.horsetrack.equinecare.modules.finance.service.ProtocolPhaseBilling;
import com.horsetrack.equinecare.modules.medical.entity.*;
import com.horsetrack.equinecare.modules.medical.repository.*;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class ProtocolSupplementMappingTest {
    @Test void pendingAndShortRequestsAreVisibleWithFeedbackButWithoutInternalNotes() {
        var protocols = mock(TreatmentProtocolRepository.class);
        var holds = mock(StockHoldRepository.class);
        var notes = mock(ProtocolProgressNoteRepository.class);
        var mapper = new TreatmentProtocolMapper(protocols, holds, notes,
                mock(ProtocolPhaseBilling.class), mock(DispensingHistory.class));
        var vet = User.builder().userId(12).fullName("Bác sĩ").build();
        var protocol = TreatmentProtocol.builder().protocolId(8).state("IN_TREATMENT").vet(vet)
                .horse(Horse.builder().horseId(3).build()).build();
        var medicine = InventoryItem.builder().itemId(4).itemName("Medicine").build();
        var hold = StockHold.builder().holdId(31).protocolId(8).item(medicine).qtyNeeded(3d)
                .qtyHeld(0d).status("PENDING_REVIEW").build();
        when(holds.findByProtocolIdAndStatusIn(8, List.of("PENDING_REVIEW", "HELD", "SHORT"))).thenReturn(List.of(hold));
        when(holds.findByProtocolIdOrderByHoldIdAsc(8)).thenReturn(List.of(hold));
        when(notes.findByProtocol_ProtocolIdOrderByWrittenAtAsc(8)).thenReturn(List.of(
                ProtocolProgressNote.builder().writtenBy(vet).content("SUPPLEMENT_REQUEST:31:2").build(),
                ProtocolProgressNote.builder().writtenBy(vet).content("SUPPLEMENT_REASON:31:Cần bổ sung").build(),
                ProtocolProgressNote.builder().writtenBy(vet).content("SUPPLEMENT_DOSAGE:31:1 chai/ngày").build(),
                ProtocolProgressNote.builder().writtenBy(vet).content("SUPPLEMENT_FEEDBACK:31:Kho thiếu thuốc").build(),
                ProtocolProgressNote.builder().writtenBy(vet).content("Ghi chú khám bệnh").build()));
        var dto = mapper.toDTO(protocol, true);
        assertThat(dto.getPendingSupplement()).isTrue();
        assertThat(dto.getPendingSupplementReview()).isTrue();
        assertThat(dto.getSupplementShortage()).isFalse();
        var answer = dto.getStockAnswer().getFirst();
        assertThat(answer.getSupplement()).isTrue();
        assertThat(answer.getCanReviseSupplement()).isTrue();
        assertThat(answer.getSupplementPhaseNo()).isEqualTo(2);
        assertThat(answer.getSupplementReviewNote()).isEqualTo("Kho thiếu thuốc");
        assertThat(answer.getSupplementDosage()).isEqualTo("1 chai/ngày");
        assertThat(dto.getProgressNotes()).hasSize(1);
        hold.setStatus("SHORT");
        assertThat(mapper.toDTO(protocol, true).getSupplementShortage()).isTrue();
        hold.setStatus("HELD");
        assertThat(mapper.toDTO(protocol, true).getStockAnswer().getFirst().getCanReviseSupplement()).isFalse();
    }
}
