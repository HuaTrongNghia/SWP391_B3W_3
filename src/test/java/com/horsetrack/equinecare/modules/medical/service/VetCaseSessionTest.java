package com.horsetrack.equinecare.modules.medical.service;

import com.horsetrack.equinecare.common.exception.GlobalExceptionHandler;
import com.horsetrack.equinecare.modules.medical.controller.MedicalRecoveryController;
import com.horsetrack.equinecare.modules.medical.entity.VetCase;
import com.horsetrack.equinecare.modules.medical.repository.VetCaseRepository;
import com.horsetrack.equinecare.modules.training.entity.SessionReading;
import com.horsetrack.equinecare.modules.training.entity.TrainingPlan;
import com.horsetrack.equinecare.modules.training.entity.TrainingSession;
import com.horsetrack.equinecare.modules.training.repository.SessionReadingRepository;
import com.horsetrack.equinecare.modules.training.repository.TrainingAlertRepository;
import com.horsetrack.equinecare.modules.training.repository.TrainingPlanAdjustmentRepository;
import com.horsetrack.equinecare.modules.training.repository.TrainingSessionRepository;
import com.horsetrack.equinecare.modules.training.service.SessionReadingView;
import com.horsetrack.equinecare.modules.training.service.SessionVetLink;
import com.horsetrack.equinecare.modules.training.service.SimulationView;
import com.horsetrack.equinecare.modules.training.service.TrainingSessionMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class VetCaseSessionTest {
    private final VetCaseRepository cases = mock(VetCaseRepository.class);
    private final TrainingSessionRepository sessions = mock(TrainingSessionRepository.class);
    private final SessionReadingRepository readings = mock(SessionReadingRepository.class);
    private final TrainingSession session = TrainingSession.builder().sessionId(5).status("WAITING_VET").activityType("Sức bền")
            .sessionDate(LocalDateTime.of(2026, 12, 17, 1, 0)).build();
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        TrainingPlan.builder().planId(2).planName("Sức bền").status("ACTIVE").startDate(LocalDate.of(2026, 12, 1)).build().addSession(session);
        var view = new SessionReadingView(readings);
        ReflectionTestUtils.setField(view, "defaultMaxHeartRate", 180);
        ReflectionTestUtils.setField(view, "defaultMaxSpeedKmh", new BigDecimal("60"));
        var mapper = new TrainingSessionMapper(view, new SessionVetLink(cases),
                new SimulationView(mock(TrainingAlertRepository.class), mock(TrainingPlanAdjustmentRepository.class)));
        var service = new MedicalRecoveryService(null, cases, null, null, null, null, null, null, null, null, sessions, mapper);
        mvc = MockMvcBuilders.standaloneSetup(new MedicalRecoveryController(service)).setControllerAdvice(new GlobalExceptionHandler()).build();
    }

    @Test
    void vetReadsEveryReadingOfTheSessionBehindTheCase() throws Exception {
        VetCase c = VetCase.builder().caseId(15).caseCode("C-0015").trainingDayId(5).build();
        when(cases.findByCaseCode("C-0015")).thenReturn(Optional.of(c));
        when(cases.findSessionStops(List.of(5))).thenReturn(List.of(c));
        when(sessions.findById(5)).thenReturn(Optional.of(session));
        when(readings.findBySession_SessionIdInOrderByRecordedAtAscReadingIdAsc(List.of(5)))
                .thenReturn(List.of(reading(1L, 150), reading(2L, 195)));

        mvc.perform(get("/api/v1/medical/cases/C-0015/session")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.sessionId").value(5))
                .andExpect(jsonPath("$.data.vetCaseCode").value("C-0015"))
                .andExpect(jsonPath("$.data.canForceClose").value(false))
                .andExpect(jsonPath("$.data.maxHeartRate").value(180))
                .andExpect(jsonPath("$.data.readings.length()").value(2))
                .andExpect(jsonPath("$.data.readings[1].heartRate").value(195));
    }

    @Test
    void caseOutsideTrainingOrUnknownCaseIsNotFound() throws Exception {
        when(cases.findByCaseCode("C-0014")).thenReturn(Optional.of(VetCase.builder().caseId(14).caseCode("C-0014").build()));

        mvc.perform(get("/api/v1/medical/cases/C-0014/session")).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/medical/cases/C-9999/session")).andExpect(status().isNotFound());
    }

    @Test
    void onlyVeterinariansMayOpenTheSession() throws Exception {
        var rule = MedicalRecoveryController.class.getMethod("session", String.class).getAnnotation(PreAuthorize.class);
        assertThat(rule.value()).isEqualTo("hasAuthority('Veterinarian')");
    }

    private SessionReading reading(Long id, int heartRate) {
        return SessionReading.builder().readingId(id).session(session).heartRateBpm(heartRate).speedKmh(new BigDecimal("40"))
                .readingPhase(SessionReading.PHASE_SESSION).recordedAt(LocalDateTime.of(2026, 12, 17, 1, id.intValue())).build();
    }
}
