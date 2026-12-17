package com.horsetrack.equinecare.modules.medical.service;

import com.horsetrack.equinecare.modules.auth.entity.User;
import com.horsetrack.equinecare.modules.auth.repository.UserRepository;
import com.horsetrack.equinecare.modules.horse.entity.Horse;
import com.horsetrack.equinecare.modules.horse.repository.HorseRepository;
import com.horsetrack.equinecare.modules.inventory.entity.InventoryItem;
import com.horsetrack.equinecare.modules.inventory.repository.InventoryItemRepository;
import com.horsetrack.equinecare.modules.inventory.service.ProtocolStockService;
import com.horsetrack.equinecare.modules.medical.dto.ProtocolCreateRequestDTO;
import com.horsetrack.equinecare.modules.medical.entity.TreatmentProtocol;
import com.horsetrack.equinecare.modules.medical.repository.TreatmentProtocolRepository;
import com.horsetrack.equinecare.modules.notification.service.AppNotificationService;
import com.horsetrack.equinecare.modules.finance.service.ProtocolPhaseBilling;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.*;
import org.mockito.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import java.time.LocalDate;
import java.util.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;

class ProtocolWarehouseNotificationTest {
    @Mock TreatmentProtocolRepository protocols;
    @Mock HorseRepository horses;
    @Mock UserRepository users;
    @Mock InventoryItemRepository items;
    @Mock AppNotificationService notifications;
    @Mock TreatmentProtocolMapper mapper;
    @Mock EntityManager em;
    @Mock ProtocolStockService stock;
    @Mock ProtocolPhaseBilling billing;
    @InjectMocks MedicalManagementService service;
    AutoCloseable mocks;
    Horse horse = Horse.builder().horseId(3).horseName("Horse").isLocked(true).build();
    User warehouse = User.builder().userId(4).roleName("Warehouse Manager").build();

    @BeforeEach void setup() {
        mocks = MockitoAnnotations.openMocks(this);
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("vet", null));
        when(users.findByUsername("vet")).thenReturn(Optional.of(User.builder().userId(2).fullName("Vet").build()));
        when(users.findByRoleNameInAndIsActiveTrue(List.of("Warehouse Manager"))).thenReturn(List.of(warehouse));
        when(horses.findByIdForUpdate(3)).thenReturn(Optional.of(horse));
        when(items.findById(8)).thenReturn(Optional.of(InventoryItem.builder().itemId(8).category("Thuốc").build()));
        when(protocols.saveAndFlush(any())).thenAnswer(i -> {
            TreatmentProtocol p = i.getArgument(0);
            if (p.getProtocolId() == null) p.setProtocolId(9);
            return p;
        });
    }
    @AfterEach void cleanup() throws Exception { SecurityContextHolder.clearContext(); mocks.close(); }

    ProtocolCreateRequestDTO request() {
        var phase = new ProtocolCreateRequestDTO.Phase();
        phase.setPhaseName("Phase"); phase.setStartDate(LocalDate.now()); phase.setDurationDays(1);
        var item = new ProtocolCreateRequestDTO.Item();
        item.setItemId(8); item.setQuantity(1.0);
        phase.setItems(List.of(item));
        return ProtocolCreateRequestDTO.builder().horseId(3).diagnosis("Diagnosis").phases(List.of(phase)).build();
    }
    void verifyBell() {
        verify(notifications).pushAll(eq(List.of(warehouse)), eq("PROTOCOL_STOCK"), contains("#9"),
                contains("Horse"), eq("/warehouse"));
    }
    @Test void creatingProtocolNotifiesActiveWarehouseStaff() {
        service.createProtocol(request());
        verifyBell();
    }
    @Test void replacementProtocolAlsoNotifiesWarehouse() {
        var old = TreatmentProtocol.builder().protocolId(7).horse(horse).state("WAITING_STOCK_CHECK").versionNo(1).build();
        when(protocols.findByIdForUpdate(7)).thenReturn(Optional.of(old));
        service.createNewVersion(7, request());
        verifyBell();
    }
}
