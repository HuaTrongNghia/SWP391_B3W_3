package com.horsetrack.equinecare.modules.training.service;

import com.horsetrack.equinecare.modules.auth.entity.User;
import com.horsetrack.equinecare.modules.auth.repository.UserRepository;
import com.horsetrack.equinecare.modules.horse.entity.Horse;
import com.horsetrack.equinecare.modules.notification.service.*;
import com.horsetrack.equinecare.modules.training.entity.*;
import com.horsetrack.equinecare.modules.training.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import java.time.LocalDateTime;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;

class SessionLateNotifierTest {
    private final LocalDateTime start = LocalDateTime.of(2026, 12, 18, 10, 0);

    @ParameterizedTest
    @ValueSource(strings = {"PENDING", "CONFIRMED", "IN_PROGRESS", "PAUSED_PENDING_TRAINER"})
    void allOpenStatesBecomeLateAfter45Minutes(String status) {
        var session = TrainingSession.builder().sessionDate(start).status(status).build();
        assertThat(SessionLateNotifier.lateMinutes(session, start.plusMinutes(45))).isZero();
        assertThat(SessionLateNotifier.lateMinutes(session, start.plusMinutes(45).plusSeconds(1))).isEqualTo(1);
        assertThat(SessionLateNotifier.lateMinutes(session, start.plusHours(13))).isEqualTo(735);
    }

    @ParameterizedTest
    @ValueSource(strings = {"COMPLETED", "CANCELLED", "STOPPED", "WAITING_VET"})
    void closedOrVetSessionsAreNotLate(String status) {
        assertThat(SessionLateNotifier.lateMinutes(TrainingSession.builder().sessionDate(start).status(status).build(),
                start.plusDays(1))).isZero();
    }

    @Test
    void notifiesOnceAndKeepsMarkerEvenWithLongExistingNotes() {
        var sessions = mock(TrainingSessionRepository.class);
        var plans = mock(TrainingPlanRepository.class);
        var users = mock(UserRepository.class);
        var notices = mock(AppNotificationService.class);
        User owner = User.builder().userId(1).build();
        var plan = TrainingPlan.builder().planName("Plan").status("ACTIVE")
                .horse(Horse.builder().horseName("Horse").owner(owner).build()).build();
        var session = TrainingSession.builder().sessionId(2).sessionDate(start).status("IN_PROGRESS").activityType("Sức bền")
                .trainingPlan(plan).notes("x".repeat(4000)).build();
        when(sessions.findByStatusInAndSessionDateBefore(anyCollection(), any())).thenReturn(List.of(session));
        when(sessions.findByIdForUpdate(2)).thenReturn(Optional.of(session));
        var service = new SessionLateNotifier(sessions, plans, users, mock(EmailService.class), notices);
        assertThat(service.notifyAt(start.plusHours(1))).isEqualTo(1);
        assertThat(service.notifyAt(start.plusHours(2))).isZero();
        verify(notices).push(eq(owner), eq("SESSION_LATE"), anyString(), contains("45 phút"), eq("/owner"));
        assertThat(session.getStatus()).isEqualTo("IN_PROGRESS");
        assertThat(session.getNotes()).startsWith(SessionLateNotifier.MARK).hasSize(4000);
    }
}
