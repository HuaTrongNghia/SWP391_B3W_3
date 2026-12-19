package com.horsetrack.equinecare.modules.medical.service;

import com.horsetrack.equinecare.common.exception.ConflictException;
import com.horsetrack.equinecare.modules.medical.entity.TreatmentProtocol;
import com.horsetrack.equinecare.modules.medical.entity.VetCase;
import java.util.List;

/** Cổng lâm sàng dùng chung cho xác nhận hồi phục và đóng ca. */
public final class CaseTreatmentRecoveryPolicy {
    private CaseTreatmentRecoveryPolicy() {}

    public static boolean requiresTreatment(VetCase c) {
        if (c.getRequiresTreatment() != null) return c.getRequiresTreatment();
        // Tương thích ca cũ: đã khám, còn theo dõi và đang khóa tập nhưng chưa có cột kết luận.
        return "MONITORING".equals(c.getStatus()) && c.getAssignedVet() != null
                && c.getHorse() != null && Boolean.TRUE.equals(c.getHorse().getIsLocked());
    }

    public static void assertCompletedTreatment(VetCase c, List<TreatmentProtocol> protocols) {
        if (!requiresTreatment(c)) return;
        if (protocols.stream().noneMatch(p -> c.getCaseId().equals(p.getCaseId()) && "COMPLETED".equals(p.getState()))) {
            throw new ConflictException("Ca " + c.getCaseCode()
                    + " đã kết luận cần điều trị. Phải lập và hoàn thành phác đồ điều trị của ca này trước khi xác nhận hồi phục hoặc đóng ca.");
        }
    }
}
