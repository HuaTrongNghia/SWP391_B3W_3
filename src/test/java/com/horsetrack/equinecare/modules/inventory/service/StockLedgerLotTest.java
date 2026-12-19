package com.horsetrack.equinecare.modules.inventory.service;

import com.horsetrack.equinecare.modules.auth.entity.User;
import com.horsetrack.equinecare.modules.auth.repository.UserRepository;
import com.horsetrack.equinecare.modules.inventory.entity.*;
import com.horsetrack.equinecare.modules.inventory.repository.*;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.*;
import org.mockito.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDate;
import java.util.*;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class StockLedgerLotTest {
    @Mock InventoryItemRepository items;
    @Mock InventoryLotRepository lotRepository;
    @Mock StockTransactionRepository transactions;
    @Mock UserRepository users;
    @Mock EntityManager em;
    @InjectMocks StockLedgerService ledger;
    AutoCloseable mocks;
    final InventoryItem item = InventoryItem.builder().itemId(4).itemName("Thuốc").currentStock(10d).heldStock(0d).build();
    final InventoryLot expired = InventoryLot.builder().lotId(1).item(item).lotNo("CU").quantity(6d).expiryDate(LocalDate.now().minusDays(1)).build();
    final InventoryLot fresh = InventoryLot.builder().lotId(2).item(item).lotNo("MOI").quantity(4d).expiryDate(LocalDate.now()).build();

    @BeforeEach void setUp() {
        mocks = MockitoAnnotations.openMocks(this);
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("kho", null));
        when(users.findByUsername("kho")).thenReturn(Optional.of(User.builder().userId(1).build()));
        when(em.find(InventoryItem.class, 4)).thenReturn(item);
        when(lotRepository.findByItem_ItemIdOrderByExpiryDateAscLotIdAsc(4)).thenReturn(List.of(expired, fresh));
        when(lotRepository.findByItem_ItemIdAndLotNo(4, "CU")).thenReturn(Optional.of(expired));
        when(lotRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(transactions.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));
    }
    @AfterEach void tearDown() throws Exception { SecurityContextHolder.clearContext(); mocks.close(); }

    @Test void expiredLotsAreNotAvailableAndCannotBeHeld() {
        assertThat(ledger.availableLocked(4)).isEqualTo(4d);
        assertThatIllegalArgumentException().isThrownBy(() -> ledger.hold(4, 5, "PROTOCOL", 8, ""));
    }

    @Test void heldIssueSkipsExpiredLotAndRefusesWhenOnlyExpiredStockIsLeft() {
        item.setHeldStock(8d);
        ledger.issueHeldFefo(4, 3, "PROTOCOL", 8, "");
        assertThat(expired.getQuantity()).isEqualTo(6d);
        assertThat(fresh.getQuantity()).isEqualTo(1d);
        assertThatIllegalArgumentException().isThrownBy(() -> ledger.issueHeldFefo(4, 3, "PROTOCOL", 8, "")).withMessageContaining("hết hạn");
        assertThat(item.getCurrentStock()).isEqualTo(7d);
    }

    @Test void expiredLotCannotBeIssuedButCanBeDisposed() {
        assertThatIllegalArgumentException().isThrownBy(() -> ledger.issue(4, 1, "CU", "ISSUE", "OTHER", null, "")).withMessageContaining("hết hạn");
        ledger.issue(4, 6, "CU", "DISPOSE", "OTHER", null, "");
        assertThat(expired.getQuantity()).isZero();
        assertThat(item.getCurrentStock()).isEqualTo(4d);
    }

    @Test void issueAndAdjustWithoutLotKeepLotTotalsWithinStock() {
        ledger.issue(4, 2, null, "ISSUE", "REQUISITION", 1, "");
        assertThat(fresh.getQuantity()).isEqualTo(2d);
        ledger.adjust(4, -5, null, "OTHER", null, "");
        assertThat(item.getCurrentStock()).isEqualTo(3d);
        assertThat(expired.getQuantity() + fresh.getQuantity()).isEqualTo(3d);
    }
}
