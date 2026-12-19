package com.horsetrack.equinecare.modules.medical.service;

import com.horsetrack.equinecare.common.exception.ConflictException;
import com.horsetrack.equinecare.modules.auth.entity.User;
import com.horsetrack.equinecare.modules.inventory.entity.StockHold;
import com.horsetrack.equinecare.modules.medical.entity.*;
import com.horsetrack.equinecare.modules.medical.repository.ProtocolProgressNoteRepository;

import java.time.LocalDateTime;
import java.util.*;
import java.util.regex.Pattern;

/** Liên kết yêu cầu bổ sung với giai đoạn qua nhật ký hệ thống hiện có, không đổi schema. */
public final class ProtocolSupplementNotes {
    private static final Pattern META = Pattern.compile("^SUPPLEMENT_(REQUEST|REASON|DOSAGE|FEEDBACK):(\\d+):(.*)$", Pattern.DOTALL);
    private static final Pattern HOLD = Pattern.compile("^SUPPLEMENT_HOLD:(\\d+)$");

    private ProtocolSupplementNotes() {}

    public static final class Request {
        public Integer phaseNo;
        public String reason;
        public String dosage;
        public String feedback;
    }

    public static Map<Integer, Request> read(List<ProtocolProgressNote> notes) {
        Map<Integer, Request> result = new LinkedHashMap<>();
        for (var note : notes) {
            String content = Objects.toString(note.getContent(), "");
            var match = META.matcher(content);
            if (match.matches()) {
                var row = result.computeIfAbsent(Integer.valueOf(match.group(2)), id -> new Request());
                switch (match.group(1)) {
                    case "REQUEST" -> row.phaseNo = Integer.valueOf(match.group(3));
                    case "REASON" -> row.reason = match.group(3);
                    case "DOSAGE" -> row.dosage = match.group(3);
                    case "FEEDBACK" -> row.feedback = match.group(3);
                    default -> throw new IllegalStateException();
                }
            } else {
                var old = HOLD.matcher(content);
                if (old.matches()) result.computeIfAbsent(Integer.valueOf(old.group(1)), id -> new Request());
            }
        }
        return result;
    }

    public static void register(ProtocolProgressNoteRepository notes, TreatmentProtocol protocol, StockHold hold,
                                Integer phaseNo, String reason, String dosage, User actor) {
        write(notes, protocol, actor, "SUPPLEMENT_REQUEST:" + hold.getHoldId() + ":" + phaseNo);
        write(notes, protocol, actor, "SUPPLEMENT_REASON:" + hold.getHoldId() + ":" + reason);
        write(notes, protocol, actor, "SUPPLEMENT_DOSAGE:" + hold.getHoldId() + ":" + Objects.toString(dosage, ""));
    }

    public static void feedback(ProtocolProgressNoteRepository notes, TreatmentProtocol protocol, StockHold hold, String text, User actor) {
        write(notes, protocol, actor, "SUPPLEMENT_FEEDBACK:" + hold.getHoldId() + ":" + text);
    }

    private static void write(ProtocolProgressNoteRepository notes, TreatmentProtocol protocol, User actor, String content) {
        notes.save(ProtocolProgressNote.builder().protocol(protocol).writtenBy(actor)
                .writtenAt(LocalDateTime.now()).content(content).build());
    }

    public static ProtocolPhase phase(TreatmentProtocol protocol, StockHold hold, Map<Integer, Request> metadata) {
        Request request = metadata.get(hold.getHoldId());
        List<ProtocolPhase> candidates = protocol.getPhases().stream()
                .filter(ph -> request == null || request.phaseNo == null || request.phaseNo.equals(ph.getPhaseNo()))
                .filter(ph -> ph.getItems().stream().anyMatch(line -> line.getItem().getItemId().equals(hold.getItem().getItemId())))
                .toList();
        if (candidates.size() != 1) {
            throw new ConflictException("Yêu cầu bổ sung #" + hold.getHoldId()
                    + " chưa xác định được duy nhất giai đoạn. Không thể duyệt hoặc sửa tự động yêu cầu cũ này.");
        }
        return candidates.getFirst();
    }

    public static boolean isSupplement(StockHold hold, Map<Integer, Request> metadata) {
        return metadata.containsKey(hold.getHoldId()) || "PENDING_REVIEW".equals(hold.getStatus());
    }

    public static boolean internal(String content) {
        return content != null && content.startsWith("SUPPLEMENT_");
    }
}
