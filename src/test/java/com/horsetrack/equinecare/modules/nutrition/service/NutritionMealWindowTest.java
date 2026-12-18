package com.horsetrack.equinecare.modules.nutrition.service;

import com.horsetrack.equinecare.modules.auth.entity.*;
import com.horsetrack.equinecare.modules.auth.repository.GroomProfileRepository;
import com.horsetrack.equinecare.modules.care.entity.CareTask;
import com.horsetrack.equinecare.modules.care.repository.CareTaskRepository;
import com.horsetrack.equinecare.modules.care.service.HorseScheduleGuard;
import com.horsetrack.equinecare.modules.horse.entity.*;
import com.horsetrack.equinecare.modules.inventory.entity.*;
import com.horsetrack.equinecare.modules.inventory.repository.MaterialRequisitionRepository;
import com.horsetrack.equinecare.modules.nutrition.entity.*;
import com.horsetrack.equinecare.modules.nutrition.repository.NutritionPlanRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import java.time.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import org.mockito.ArgumentCaptor;

class NutritionMealWindowTest {
    final CareTaskRepository tasks = mock(CareTaskRepository.class);
    final GroomProfileRepository grooms = mock(GroomProfileRepository.class);
    final NutritionPlanRepository plans = mock(NutritionPlanRepository.class);
    final NutritionRequisitions requisitions = mock(NutritionRequisitions.class);
    final EntityManager em = mock(EntityManager.class);
    final HorseScheduleGuard guard = mock(HorseScheduleGuard.class);
    final NutritionFeedTaskService feed = new NutritionFeedTaskService(tasks, grooms, plans, null, em, requisitions, guard);

    NutritionPlan plan() {
        var horse = Horse.builder().horseId(3).horseName("Horse").stall(Stall.builder().barnZone("A").build()).build();
        var plan = NutritionPlan.builder().planId(18).horse(horse).status("ACTIVE")
                .startDate(LocalDate.now()).endDate(LocalDate.now().plusDays(2)).build();
        var item = InventoryItem.builder().itemId(8).itemName("Feed").unit("kg").build();
        for (String meal : List.of("MORNING", "NOON", "EVENING")) {
            plan.getDetails().add(NutritionPlanDetail.builder().mealType(meal).quantity(1.0).inventoryItem(item).build());
        }
        return plan;
    }

    @Test void mealIsStillAvailableAfterScheduledTimeUntilExpiry() {
        ReflectionTestUtils.setField(feed, "eveningTime", "17:00");
        ReflectionTestUtils.setField(feed, "expireMinutes", 90L);
        LocalDate day = LocalDate.of(2026, 12, 18);
        assertThat(feed.isMealAvailable(day, "EVENING", day.atTime(17, 20))).isTrue();
        assertThat(feed.isMealAvailable(day, "EVENING", day.atTime(18, 30))).isTrue();
        assertThat(feed.isMealAvailable(day, "EVENING", day.atTime(18, 30, 1))).isFalse();
        assertThat(feed.isMealAvailable(day.plusDays(1), "EVENING", day.atTime(23, 0))).isTrue();
    }

    @Test void currentDayRequestIncludesUnexpiredMealAndDoesNotDuplicateIssuedDay() {
        var reqs = mock(MaterialRequisitionRepository.class);
        var available = mock(NutritionFeedTaskService.class);
        when(available.isMealAvailable(any(), eq("EVENING"), any())).thenReturn(true);
        var stock = new NutritionStockService(reqs, plans, requisitions, available, null, null, null, em);
        var plan = plan();
        assertThat(stock.requestForDay(plan, LocalDate.now(), true)).isEqualTo(1);
        var row = ArgumentCaptor.forClass(MaterialRequisition.class);
        verify(reqs).save(row.capture());
        assertThat(row.getValue().getQuantity()).isEqualTo(1.0);
        assertThat(row.getValue().getNeededBy()).isEqualTo(LocalDate.now());
        assertThat(row.getValue().getStatus()).isEqualTo("SUBMITTED");
        when(requisitions.liveForDay(18, LocalDate.now())).thenReturn(List.of(row.getValue()));
        clearInvocations(reqs);
        assertThat(stock.requestForDay(plan, LocalDate.now(), true)).isZero();
        verifyNoInteractions(reqs);
    }

    @Test void issuingAfterMealTimeStillCreatesTaskWithinAllowedWindow() {
        String time = LocalTime.now().minusSeconds(1).withNano(0).toString();
        for (String field : List.of("morningTime", "noonTime", "eveningTime")) ReflectionTestUtils.setField(feed, field, time);
        ReflectionTestUtils.setField(feed, "expireMinutes", 90L);
        var plan = plan();
        when(requisitions.isDayIssued(18, LocalDate.now())).thenReturn(true);
        when(grooms.findActiveGroomsInZone("A")).thenReturn(List.of(GroomProfile.builder().user(User.builder().userId(4).build()).build()));
        when(guard.firstFreeCareTime(anyInt(), any(), any())).thenAnswer(i -> i.getArgument(2));
        assertThat(feed.generateForPlan(plan, LocalDate.now(), true)).isEqualTo(3);
        verify(tasks, times(3)).save(any(CareTask.class));
    }

    @Test void noTaskIsGeneratedWhenWarehouseHasNotIssuedThatDay() {
        assertThat(feed.generateForPlan(plan(), LocalDate.now(), true)).isZero();
        verifyNoInteractions(tasks);
    }

    @Test void prepareDoesNotAllowHistoricalIssuance() {
        var stock = new NutritionStockService(null, plans, requisitions, feed, null, null, null, em);
        assertThatThrownBy(() -> stock.prepareDay(18, LocalDate.now().minusDays(1))).isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(plans, em);
    }

    @Test void reconciliationCreatesMissingCurrentDayRequestAndNotifiesWarehouse() {
        var reqs = mock(MaterialRequisitionRepository.class);
        var available = mock(NutritionFeedTaskService.class);
        var stock = new NutritionStockService(reqs, plans, requisitions, available, null, null, null, em);
        var plan = plan();
        when(plans.findByStatusOrderByCreatedDateDesc("ACTIVE")).thenReturn(List.of(plan));
        when(available.isMealAvailable(any(), eq("EVENING"), any())).thenReturn(true);
        stock.reconcileCurrentDay();
        verify(reqs).save(any(MaterialRequisition.class));
        verify(requisitions).notifyWarehouse(eq("NUTRITION_STOCK"), anyString(), contains("1 phiếu"));
        when(requisitions.liveForDay(18, LocalDate.now())).thenReturn(List.of(MaterialRequisition.builder().status("ISSUED").build()));
        clearInvocations(reqs, requisitions);
        stock.reconcileCurrentDay();
        verifyNoInteractions(reqs);
        verify(requisitions, never()).notifyWarehouse(anyString(), anyString(), anyString());
    }
}
