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
    final InventoryLot older = InventoryLot.builder().lotId(1).item(item).lotNo("CU").quantity(6d).expiryDate(LocalDate.now().minusDays(1)).build();
    final InventoryLot newer = InventoryLot.builder().lotId(2).item(item).lotNo("MOI").quantity(4d).expiryDate(LocalDate.now()).build();

    @BeforeEach void setUp() {
        mocks = MockitoAnnotations.openMocks(this);
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("kho", null));
        when(users.findByUsername("kho")).thenReturn(Optional.of(User.builder().userId(1).build()));
        when(em.find(InventoryItem.class, 4)).thenReturn(item);
        when(lotRepository.findByItem_ItemIdOrderByExpiryDateAscLotIdAsc(4)).thenReturn(List.of(older, newer));
        when(lotRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(transactions.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));
    }
    @AfterEach void tearDown() throws Exception { SecurityContextHolder.clearContext(); mocks.close(); }

    @Test void issueAndAdjustWithoutLotKeepLotTotalsWithinStock() {
        ledger.issue(4, 2, null, "ISSUE", "REQUISITION", 1, "");
        assertThat(older.getQuantity()).isEqualTo(4d);
        ledger.adjust(4, -5, null, "OTHER", null, "");
        assertThat(item.getCurrentStock()).isEqualTo(3d);
        assertThat(older.getQuantity() + newer.getQuantity()).isEqualTo(3d);
    }
}
