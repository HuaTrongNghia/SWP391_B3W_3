package com.horsetrack.equinecare.modules.training.service;

import com.horsetrack.equinecare.modules.auth.entity.User;
import com.horsetrack.equinecare.modules.auth.repository.UserRepository;
import com.horsetrack.equinecare.modules.notification.service.AppNotificationService;
import com.horsetrack.equinecare.modules.notification.service.EmailService;
import com.horsetrack.equinecare.modules.training.entity.TrainingPlan;
import com.horsetrack.equinecare.modules.training.entity.TrainingSession;
import com.horsetrack.equinecare.modules.training.repository.TrainingPlanRepository;
import com.horsetrack.equinecare.modules.training.repository.TrainingSessionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.util.HtmlUtils;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** Buổi còn mở sau 45 phút từ giờ phân công: báo quản lý và chủ ngựa một lần. */
@Slf4j
@Component
@RequiredArgsConstructor
public class SessionLateNotifier {

    static final String MARK = "Đã báo trễ";
    private static final List<String> LATE_STATUSES = List.of("PENDING", "CONFIRMED", "IN_PROGRESS", "PAUSED_PENDING_TRAINER");

    public static long lateMinutes(TrainingSession session, LocalDateTime now) {
        if (session.getSessionDate() == null || !LATE_STATUSES.contains(session.getStatus())) return 0;
        long seconds = java.time.Duration.between(session.getSessionDate().plusMinutes(45), now).getSeconds();
        return seconds <= 0 ? 0 : (seconds + 59) / 60;
    }

    private final TrainingSessionRepository sessionRepository;
    private final TrainingPlanRepository planRepository;
    private final UserRepository userRepository;
    private final EmailService emailService;
    private final AppNotificationService appNotifications;

    @Transactional
    public int notify(LocalDate today) {
        return notifyAt(today.equals(LocalDate.now()) ? LocalDateTime.now() : today.atTime(23, 59, 59));
    }

    @Transactional
    public int notifyAt(LocalDateTime now) {
        int n = 0;
        for (TrainingSession candidate : sessionRepository.findByStatusInAndSessionDateBefore(LATE_STATUSES, now.minusMinutes(45))) {
            TrainingSession session = sessionRepository.findByIdForUpdate(candidate.getSessionId()).orElse(null);
            if (session == null || lateMinutes(session, now) == 0) continue;
            if (session.getNotes() != null && session.getNotes().contains(MARK)) {
                continue;
            }
            TrainingPlan plan = session.getTrainingPlan();
            if (plan == null || plan.getHorse() == null) {
                continue;
            }
            String note = MARK + ": buổi " + session.getSessionDate() + " chưa hoàn thành sau 45 phút từ giờ phân công";
            String notes = StringUtils.hasText(session.getNotes()) ? note + " | " + session.getNotes() : note;
            session.setNotes(notes.length() > 4000 ? notes.substring(0, 4000) : notes);
            sessionRepository.save(session);
            if (TrainingPlanActivator.PLAN_PENDING.equalsIgnoreCase(plan.getStatus())
                    && (plan.getPausedReason() == null || plan.getPausedReason().startsWith("Trễ:"))) {
                String reason = "Trễ: buổi tập " + session.getSessionDate() + " chưa hoàn thành sau 45 phút";
                plan.setPausedReason(reason.length() > 500 ? reason.substring(0, 500) : reason);
                planRepository.save(plan);
            }
            mail(plan, session);
            n++;
        }
        return n;
    }

    private void mail(TrainingPlan plan, TrainingSession session) {
        String horse = plan.getHorse().getHorseName();
        String when = String.valueOf(session.getSessionDate());
        String plain = "Buổi tập " + session.getActivityType() + " của ngựa " + horse + " (giáo án " + plan.getPlanName()
                + ") lúc " + when + " chưa hoàn thành sau 45 phút từ giờ phân công.";
        String body = "<p>Buổi tập <b>" + HtmlUtils.htmlEscape(session.getActivityType()) + "</b> của ngựa <b>"
                + HtmlUtils.htmlEscape(horse) + "</b> (giáo án " + HtmlUtils.htmlEscape(plan.getPlanName())
                + ") lúc " + HtmlUtils.htmlEscape(when) + " chưa hoàn thành sau 45 phút từ giờ phân công.</p>"
                + "<p>Chủ ngựa thấy ghi chú trễ trên hồ sơ giáo án.</p>";
        String title = "Buổi tập trễ — " + horse;
        // QLCLB: mail + chuông. Chủ ngựa: chỉ chuông (tránh spam mail).
        for (User manager : userRepository.findByRoleNameInAndIsActiveTrue(List.of("Club Manager"))) {
            appNotifications.push(manager, "SESSION_LATE", title, plain, "/manager");
            if (!StringUtils.hasText(manager.getEmail())) continue;
            try {
                emailService.send("SESSION_LATE", manager.getEmail(), "[HorseTrack] " + title, body);
            } catch (RuntimeException ex) {
                log.warn("Không gửi được email buổi tập trễ tới {}: {}", manager.getEmail(), ex.getMessage());
            }
        }
        User owner = plan.getHorse().getOwner();
        if (owner != null) {
            appNotifications.push(owner, "SESSION_LATE", title, plain, "/owner");
        }
    }
}
