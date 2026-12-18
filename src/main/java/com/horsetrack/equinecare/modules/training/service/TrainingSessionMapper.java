package com.horsetrack.equinecare.modules.training.service;

import com.horsetrack.equinecare.modules.training.dto.TrainingSessionDTO;
import com.horsetrack.equinecare.modules.training.entity.SessionReading;
import com.horsetrack.equinecare.modules.training.entity.TrainingPlan;
import com.horsetrack.equinecare.modules.training.entity.TrainingSession;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

/** Buổi tập kèm số đo, ngưỡng và cảnh báo; dùng chung cho chi tiết giáo án và ca khám của bác sĩ. */
@Component
@RequiredArgsConstructor
public class TrainingSessionMapper {

    private final SessionReadingView sessionReadingView;
    private final SessionVetLink sessionVetLink;
    private final SimulationView simulationView;

    public List<TrainingSessionDTO> toDtos(TrainingPlan plan, List<TrainingSession> sessions) {
        var readings = sessionReadingView.load(sessions);
        var caseCodes = sessionVetLink.caseCodes(sessions.stream().map(TrainingSession::getSessionId).toList());
        var simulated = simulationView.load(sessions);
        return sessions.stream()
                .map(s -> {
                    SessionEvaluationHelper.EvaluationData eval =
                            SessionEvaluationHelper.extractEvaluation(s.getNotes());
                    var heartRateRange = sessionReadingView.heartRateRange(s);
                    TrainingSessionDTO dto = TrainingSessionDTO.builder()
                            .late(SessionLateNotifier.lateMinutes(s, LocalDateTime.now()) > 0)
                            .lateMinutes(SessionLateNotifier.lateMinutes(s, LocalDateTime.now()))
                            .sessionId(s.getSessionId())
                            .sessionDate(s.getSessionDate())
                            .activityType(s.getActivityType())
                            .status(s.getStatus())
                            .notes(SessionEvaluationHelper.removeEvaluation(s.getNotes()))
                            .assignedToId(s.getAssignedTo() != null ? s.getAssignedTo().getUserId() : null)
                            .assignedToName(s.getAssignedTo() != null ? s.getAssignedTo().getFullName() : null)
                            .evaluationScore(eval != null ? eval.getScore() : null)
                            .evaluationComment(eval != null ? eval.getComment() : null)
                            .evaluatedBy(eval != null ? eval.getBy() : null)
                            .evaluatedAt(eval != null ? eval.getAt() : null)
                            .minHeartRate(heartRateRange.min())
                            .maxHeartRate(heartRateRange.max())
                            .maxSpeedKmh(sessionReadingView.maxSpeedKmh(s))
                            .totalDistanceM(s.getTotalDistanceM())
                            .targetSpeedKmh(s.getTargetSpeedKmh())
                            .segments(SessionDistanceTracking.segments(s, readings.get(s.getSessionId())))
                            .monitoringStatus(sessionReadingView.monitoringStatus(s, readings.get(s.getSessionId())))
                            .startedAt(s.getStartedAt())
                            .pausedAt(s.getPausedAt())
                            .pausedReason(s.getPausedReason())
                            .readings(sessionReadingView.phase(readings.get(s.getSessionId()), SessionReading.PHASE_SESSION))
                            .recovery(sessionReadingView.phase(readings.get(s.getSessionId()), SessionReading.PHASE_RECOVERY))
                            .phaseNo(s.getSessionDate() == null ? null : TrainingPlanPhases
                                    .phaseOn(plan, s.getSessionDate().toLocalDate()).map(ph -> ph.getPhaseNo()).orElse(null))
                            .vetCaseCode(caseCodes.get(s.getSessionId()))
                            .canForceClose(TrainingAdminService.canForceClose(s))
                            .build();
                    simulated.fill(dto, s, readings.get(s.getSessionId()));
                    return dto;
                })
                .toList();
    }
}
