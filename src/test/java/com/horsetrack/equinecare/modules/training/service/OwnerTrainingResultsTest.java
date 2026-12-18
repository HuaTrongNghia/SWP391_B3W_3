package com.horsetrack.equinecare.modules.training.service;

import com.horsetrack.equinecare.modules.auth.entity.User;
import com.horsetrack.equinecare.modules.auth.repository.UserRepository;
import com.horsetrack.equinecare.modules.horse.entity.Horse;
import com.horsetrack.equinecare.modules.horse.repository.HorseRepository;
import com.horsetrack.equinecare.modules.horse.service.HorseAccessGuard;
import com.horsetrack.equinecare.modules.notification.entity.AppNotification;
import com.horsetrack.equinecare.modules.notification.repository.AppNotificationRepository;
import com.horsetrack.equinecare.modules.notification.service.AppNotificationService;
import com.horsetrack.equinecare.modules.training.dto.SessionEvaluateRequestDTO;
import com.horsetrack.equinecare.modules.training.dto.SessionExecuteRequestDTO;
import com.horsetrack.equinecare.modules.training.entity.TrainingPlan;
import com.horsetrack.equinecare.modules.training.entity.TrainingSession;
import com.horsetrack.equinecare.modules.training.repository.TrainingPlanRepository;
import com.horsetrack.equinecare.modules.training.repository.TrainingSessionRepository;
import com.horsetrack.equinecare.modules.training.service.impl.OwnerTrainingServiceImpl;
import com.horsetrack.equinecare.modules.training.service.impl.TrainingExecutionServiceImpl;
import com.horsetrack.equinecare.modules.training.entity.SessionReading;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OwnerTrainingResultsTest {
    @Mock private TrainingSessionRepository sessions;
    @Mock private TrainingPlanRepository plans;
    @Mock private HorseRepository horses;
    @Mock private UserRepository users;
    @Mock private AppNotificationRepository notifications;
    @Mock private TrainingPlanActivator activator;
    @Mock private TrainingPlanLifecycle lifecycle;
    @Mock private SessionReadingView readings;
    private TrainingExecutionServiceImpl execution;
    @InjectMocks private OwnerTrainingServiceImpl progress;

    private final User owner = User.builder().userId(7).username("owner").roleName("Horse Owner").build();
    private final User trainer = User.builder().userId(9).username("trainer").fullName("HLV Linh").roleName("Trainer").build();
    private final Horse horse = Horse.builder().horseId(3).horseName("Mây").owner(owner).assignedTrainer(trainer).build();
    private final TrainingPlan plan = TrainingPlan.builder().planId(2).planName("Sức bền").status("ACTIVE").horse(horse).build();
    private final TrainingSession session = TrainingSession.builder().sessionId(5).status("IN_PROGRESS")
            .sessionDate(LocalDateTime.of(2026, 12, 3, 8, 0)).activityType("Chạy đều").notes("Nhịp ổn định").build();

    @BeforeEach
    void setUp() {
        plan.addSession(session);
        execution = new TrainingExecutionServiceImpl(sessions, plans, users, activator, new HorseAccessGuard(users),
                null, null, null, null, readings, lifecycle, null, new AppNotificationService(notifications, users),
                new SimulationView(org.mockito.Mockito.mock(com.horsetrack.equinecare.modules.training.repository.TrainingAlertRepository.class),
                        org.mockito.Mockito.mock(com.horsetrack.equinecare.modules.training.repository.TrainingPlanAdjustmentRepository.class)), null);
    }

    @AfterEach
    void clearAuthentication() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void finishingSessionNotifiesItsOwnerOnlyOnce() {
        signIn(trainer);
        when(sessions.findByIdForUpdate(5)).thenReturn(Optional.of(session));

        execution.executeSession(5, new SessionExecuteRequestDTO("COMPLETED", null));
        assertThatThrownBy(() -> execution.executeSession(5, new SessionExecuteRequestDTO("COMPLETED", null)))
                .isInstanceOf(IllegalArgumentException.class);

        assertThat(session.getStatus()).isEqualTo("COMPLETED");
        assertNotification("TRAINING_SESSION_COMPLETED", "Mây", "#5");
    }

    @Test
    void incompleteDistanceSessionCannotBeCompletedOrNotifyOwner() {
        signIn(trainer);
        session.setTotalDistanceM(new BigDecimal("900"));
        when(sessions.findByIdForUpdate(5)).thenReturn(Optional.of(session));
        when(readings.load(List.of(session))).thenReturn(Map.of());

        assertThatThrownBy(() -> execution.executeSession(5, new SessionExecuteRequestDTO("COMPLETED", null)))
                .isInstanceOf(IllegalArgumentException.class);

        assertThat(session.getStatus()).isEqualTo("IN_PROGRESS");
        verifyNoInteractions(lifecycle, notifications);
    }

    @ParameterizedTest
    @ValueSource(strings = {"COMPLETED", "STOPPED"})
    void evaluationNotifiesOwnerAndAppearsInProgress(String status) {
        session.setStatus(status);
        signIn(trainer);
        when(sessions.findByIdForUpdate(5)).thenReturn(Optional.of(session));
        when(horses.findById(3)).thenReturn(Optional.of(horse));
        when(plans.findByHorse_HorseIdOrderByCreatedAtDesc(3)).thenReturn(List.of(plan));

        when(readings.heartRateRange(session)).thenReturn(new HeartRateRange(60, 180));

        execution.evaluateSession(5, new SessionEvaluateRequestDTO(8, "Giữ nhịp tốt"));
        assertThatThrownBy(() -> execution.evaluateSession(5, new SessionEvaluateRequestDTO(9, "Đánh giá lại")))
                .isInstanceOf(IllegalArgumentException.class);
        signIn(owner);
        var result = progress.getTrainingProgress(3).getSessions().getFirst();

        assertThat(result.getEvaluationScore()).isEqualTo(8);
        assertThat(result.getEvaluationComment()).isEqualTo("Giữ nhịp tốt");
        assertThat(result.getEvaluatedBy()).isEqualTo("HLV Linh");
        assertThat(result.getEvaluatedAt()).isNotBlank();
        assertThat(result.getNotes()).isEqualTo("Nhịp ổn định");
        assertNotification("TRAINING_SESSION_EVALUATED", "Mây", "#5", "8/10", "Giữ nhịp tốt");
    }

    @Test
    void ownerReceivesEveryReadingOfManualAndUnstartedSessions() {
        var repository = org.mockito.Mockito.mock(com.horsetrack.equinecare.modules.training.repository.SessionReadingRepository.class);
        var view = new SessionReadingView(repository);
        org.springframework.test.util.ReflectionTestUtils.setField(view, "defaultMaxHeartRate", 180);
        org.springframework.test.util.ReflectionTestUtils.setField(view, "defaultMaxSpeedKmh", new BigDecimal("60"));
        var service = new OwnerTrainingServiceImpl(horses, plans, users, view, null);
        var planned = TrainingSession.builder().sessionId(6).status("PENDING").sessionDate(LocalDateTime.of(2026, 12, 2, 8, 0)).build();
        plan.addSession(planned);
        session.setStatus("COMPLETED");
        signIn(owner);
        when(horses.findById(3)).thenReturn(Optional.of(horse));
        when(plans.findByHorse_HorseIdOrderByCreatedAtDesc(3)).thenReturn(List.of(plan));
        when(repository.findBySession_SessionIdInOrderByRecordedAtAscReadingIdAsc(List.of(5, 6))).thenReturn(List.of(
                reading(1L, 120, SessionReading.PHASE_SESSION), reading(2L, 150, SessionReading.PHASE_SESSION),
                reading(3L, 90, SessionReading.PHASE_RECOVERY)));

        var result = service.getTrainingProgress(3).getSessions();

        assertThat(result.getFirst().getReadings()).extracting("heartRate").containsExactly(120, 150);
        assertThat(result.getFirst().getRecovery()).extracting("heartRate").containsExactly(90);
        assertThat(result.getFirst().getMaxHeartRate()).isEqualTo(180);
        assertThat(result.getFirst().getMonitoringStatus()).isEqualTo("RECOVERED");
        assertThat(result.getLast().getReadings()).isEmpty();
        assertThat(result.getLast().getRecovery()).isEmpty();
        assertThat(result.getLast().getMonitoringStatus()).isEqualTo("NO_READINGS");
    }

    private SessionReading reading(Long id, int heartRate, String phase) {
        return SessionReading.builder().readingId(id).session(session).heartRateBpm(heartRate).speedKmh(new BigDecimal("30"))
                .readingPhase(phase).recordedAt(LocalDateTime.of(2026, 12, 3, 8, id.intValue())).build();
    }

    @Test
    void ownerCannotReadAnotherHorsesEvaluation() {
        signIn(User.builder().userId(77).username("other").roleName("Horse Owner").build());
        when(horses.findById(3)).thenReturn(Optional.of(horse));

        assertThatThrownBy(() -> progress.getTrainingProgress(3)).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(plans, notifications);
    }

    private void assertNotification(String purpose, String... contents) {
        var saved = ArgumentCaptor.forClass(AppNotification.class);
        verify(notifications).save(saved.capture());
        AppNotification notification = saved.getValue();
        assertThat(notification.getUserId()).isEqualTo(7);
        assertThat(notification.getPurpose()).isEqualTo(purpose);
        assertThat(notification.getLink()).isEqualTo("/owner/horses/3");
        assertThat(notification.getMessage()).contains(contents);
    }

    private void signIn(User user) {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                user.getUsername(), null, List.of(new SimpleGrantedAuthority(user.getRoleName()))));
        when(users.findByUsername(user.getUsername())).thenReturn(Optional.of(user));
    }
}
