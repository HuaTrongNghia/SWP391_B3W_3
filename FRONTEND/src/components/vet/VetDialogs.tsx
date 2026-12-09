import React, { useState } from 'react';
import type { ApiError } from '../../api/http';
import { HealthStatus, HEALTH_LABEL, Horse } from '../../api/trainerApi';
import { Severity, SEVERITY_LABEL, VetCase, vetApi } from '../../api/vetApi';
import { useActor } from '../../auth/AuthContext';
import { Callout, Dialog, ReasonField, Segmented, useToast } from '../ui/Ht';


type ExamProps = { vetCase: VetCase | null; horse?: Horse; onClose: () => void; onDone: (requiresTreatment?: boolean) => void };
export const ExamDialog: React.FC<ExamProps> = (props) => (props.vetCase ? <ExamForm key={props.vetCase.id} {...props} vetCase={props.vetCase} /> : null);

type HealthStatusProps = { horse: Horse | null; onClose: () => void; onDone: () => void };
export const HealthStatusDialog: React.FC<HealthStatusProps> = (props) => (props.horse ? <HealthStatusForm key={props.horse.id} {...props} horse={props.horse} /> : null);

const HealthStatusForm: React.FC<HealthStatusProps & { horse: Horse }> = ({ horse, onClose, onDone }) => {
  const actor = useActor();
  const toast = useToast();
  const [health, setHealth] = useState<HealthStatus>(horse.health);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await vetApi.setHealthStatus(horse, health, reason, actor);
      toast(`Đã cập nhật trạng thái sức khỏe của ${horse.name}.`);
      onDone();
    } catch (e) {
      setErr((e as ApiError).message ?? 'Cập nhật thất bại.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={!!horse} onClose={onClose} icon="heart" tone="brand" busy={busy} busyLabel="Đang lưu…" width={560}
      title={`Cập nhật sức khỏe · ${horse.name}`} sub="Thay đổi này được ghi vào lịch sử y tế và Audit Log."
      confirmLabel="Lưu trạng thái" onConfirm={save}>
      {err && <Callout tone="danger" style={{ marginBottom: 14 }}>{err}</Callout>}
      <div style={{ display: 'grid', gap: 14 }}>
        <div className="ht-field" style={{ margin: 0 }}>
          <label className="ht-label" htmlFor="health-status">Trạng thái sức khỏe</label>
          <select id="health-status" className="ht-select" value={health} onChange={(e) => setHealth(e.target.value as HealthStatus)}>
            {(Object.keys(HEALTH_LABEL) as HealthStatus[]).map((h) => <option key={h} value={h}>{HEALTH_LABEL[h][0]}</option>)}
          </select>
        </div>
        <ReasonField id="health-reason" label="Lý do cập nhật" value={reason} onChange={setReason} placeholder="VD: Đã hết đau, kết quả khám lại ổn định." minHeight={72} />
      </div>
    </Dialog>
  );
};

const ExamForm: React.FC<ExamProps & { vetCase: VetCase }> = ({ vetCase, horse, onClose, onDone }) => {
  const actor = useActor();
  const toast = useToast();
  const [f, setF] = useState({
    symptoms: vetCase.note,
    diagnosis: '',
    severity: vetCase.severity,
    plan: '',
    health: (horse?.health ?? 'WATCH') as HealthStatus,
    requiresTreatment: true,
    review: '',
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await vetApi.examineCase(vetCase, f, actor);
      toast(
        f.requiresTreatment
          ? `Đã ghi nhận khám ca ${vetCase.id} và bật khóa huấn luyện (VetLock) để lập phác đồ.`
          : `Đã kết luận tiếp tục theo dõi và đóng ca ${vetCase.id}.`,
      );
      onDone(f.requiresTreatment);
    } catch (e) {
      setErr((e as ApiError).message ?? 'Lưu thất bại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!vetCase} onClose={onClose} icon="clip" tone="brand" width={640} busy={busy} busyLabel="Đang lưu…" testId="exam-case-dialog"
      title={`Khám & kết luận · ${vetCase?.id ?? ''}`} sub={vetCase ? `${vetCase.horse} · ${vetCase.type} · gửi bởi ${vetCase.sender} lúc ${vetCase.at}` : undefined}
      confirmLabel={f.requiresTreatment ? 'Lưu & chuyển lập phác đồ' : 'Lưu kết luận & đóng ca'} onConfirm={save}>
      {err && <Callout tone="danger" style={{ marginBottom: 14 }}>{err}</Callout>}
      <div style={{ display: 'grid', gap: 14 }}>
        <div className="ht-field" style={{ margin: 0 }}>
          <span className="ht-label">Kết luận xử lý<span className="ht-req">*</span></span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }} data-testid="exam-decision">
            <button
              type="button"
              className="ht-role"
              data-testid="exam-requires-treatment"
              aria-pressed={f.requiresTreatment}
              style={f.requiresTreatment ? { borderColor: 'var(--primary)', background: 'var(--primary-soft)', fontWeight: 600 } : undefined}
              onClick={() => setF({ ...f, requiresTreatment: true })}
            >
              <span><b>Cần điều trị</b><br /><small style={{ color: 'var(--muted)', fontWeight: 400 }}>Tự bật VetLock & lập phác đồ theo giai đoạn</small></span>
            </button>
            <button
              type="button"
              className="ht-role"
              data-testid="exam-continue-monitoring"
              aria-pressed={!f.requiresTreatment}
              style={!f.requiresTreatment ? { borderColor: 'var(--primary)', background: 'var(--primary-soft)', fontWeight: 600 } : undefined}
              onClick={() => setF({ ...f, requiresTreatment: false })}
            >
              <span><b>Tiếp tục theo dõi</b><br /><small style={{ color: 'var(--muted)', fontWeight: 400 }}>Đóng ca & thông báo kết luận cho chủ ngựa</small></span>
            </button>
          </div>
        </div>
        <ReasonField id="ex-sym" label="Triệu chứng ghi nhận" value={f.symptoms} onChange={(v) => setF({ ...f, symptoms: v })} placeholder="VD: Sưng nóng gân gấp chân trước trái, đau khi ấn…" minHeight={68} />
        <div className="ht-field" style={{ margin: 0 }}>
          <label className="ht-label" htmlFor="ex-dx">Chẩn đoán lâm sàng<span className="ht-req">*</span></label>
          <input id="ex-dx" data-testid="exam-diagnosis-input" className="ht-input" value={f.diagnosis} onChange={(e) => setF({ ...f, diagnosis: e.target.value })} placeholder="VD: Viêm gân gấp nông chân trước trái" />
        </div>
        <div className="ht-grid-2">
          <div className="ht-field" style={{ margin: 0 }}>
            <span className="ht-label">Mức độ</span>
            <Segmented<Severity> label="Mức độ" value={f.severity} onChange={(v) => setF({ ...f, severity: v })}
              items={(['HIGH', 'MEDIUM', 'LOW'] as Severity[]).map((s) => ({ value: s, label: SEVERITY_LABEL[s][0] }))} />
          </div>
          <div className="ht-field" style={{ margin: 0 }}>
            <label className="ht-label" htmlFor="ex-health">Tình trạng sức khỏe</label>
            <select id="ex-health" className="ht-select" style={{ height: 40, width: '100%' }} value={f.health} onChange={(e) => setF({ ...f, health: e.target.value as HealthStatus })}>
              {(Object.keys(HEALTH_LABEL) as HealthStatus[]).map((h) => <option key={h} value={h}>{HEALTH_LABEL[h][0]}</option>)}
            </select>
          </div>
        </div>
        <ReasonField id="ex-plan" label={f.requiresTreatment ? 'Hướng điều trị ban đầu' : 'Kết luận gửi chủ ngựa & người báo'} value={f.plan} onChange={(v) => setF({ ...f, plan: v })} placeholder={f.requiresTreatment ? 'VD: Chườm lạnh 2 lần/ngày, lập phác đồ chống viêm…' : 'VD: Nhịp tim đã ổn định, không có tổn thương thực thể — tiếp tục theo dõi thường quy.'} minHeight={64} />
        {f.requiresTreatment ? (
          <Callout tone="danger" icon="lock">
            Khi xác nhận <b>Cần điều trị</b>, hệ thống tự động bật <b>VetLock</b> ngừng tập luyện và vô hiệu xác nhận hồi phục cũ cho đến khi hoàn tất phác đồ, xác nhận hồi phục và tất toán chi phí ca.
          </Callout>
        ) : (
          <Callout tone="info">
            Ca khám sẽ được đóng ngay và gửi thông báo kết luận cho chủ ngựa cùng người báo sự cố.
          </Callout>
        )}
      </div>
    </Dialog>
  );
};

type HorseDialogProps = { horse: Horse | null; onClose: () => void; onDone: () => void };
export const LockDialog: React.FC<HorseDialogProps> = (props) => (props.horse ? <LockForm key={props.horse.id} {...props} /> : null);
const LockForm: React.FC<HorseDialogProps> = ({ horse, onClose, onDone }) => {
  const actor = useActor();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [review, setReview] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!horse) return;
    setBusy(true);
    try {
      const r = await vetApi.lockTraining(horse, { reason, review }, actor);
      toast(`Đã khóa huấn luyện ${horse.name}${r.pausedPlans ? ` · tạm dừng ${r.pausedPlans} giáo án` : ''}. HLV trưởng và Mã phu được thông báo.`);
      onDone();
    } catch (e) {
      setErr((e as ApiError).message ?? 'Khóa thất bại.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={!!horse} onClose={onClose} icon="lock" tone="danger" danger busy={busy} busyLabel="Đang khóa…" width={560}
      title={`Khóa huấn luyện ${horse?.name ?? ''}`} sub="Chặn mọi lịch tập, giáo án, phiên tiếp tục và đề xuất thi đấu cho đến khi Bác sĩ mở khóa (BR_01)."
      confirmLabel="Khóa huấn luyện" onConfirm={save}>
      {err && <Callout tone="danger" style={{ marginBottom: 14 }}>{err}</Callout>}
      <Callout tone="danger" testId="lock-race-refund-warning" style={{ marginBottom: 14 }}>Ngựa đang có đăng ký giải đấu sẽ bị hủy đăng ký và hoàn lệ phí.</Callout>
      <div style={{ display: 'grid', gap: 14 }}>
        <ReasonField id="lk-reason" label="Lý do khóa" value={reason} onChange={setReason} placeholder="VD: Chấn thương chân trước trái, cần nghỉ hoàn toàn." minHeight={64} />
        <ReasonField id="lk-review" label="Điều kiện đánh giá lại" value={review} onChange={setReview} placeholder="VD: Đánh giá lại sau GĐ 1 phác đồ (dự kiến 18/10)." minHeight={56} />
      </div>
    </Dialog>
  );
};

export const UnlockDialog: React.FC<HorseDialogProps> = (props) => (props.horse ? <UnlockForm key={props.horse.id} {...props} /> : null);
const UnlockForm: React.FC<HorseDialogProps> = ({ horse, onClose, onDone }) => {
  const actor = useActor();
  const toast = useToast();
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!horse) return;
    setBusy(true);
    try {
      await vetApi.unlockTraining(horse, note, actor);
      toast(`Đã mở khóa huấn luyện ${horse.name}. HLV trưởng và Mã phu được thông báo.`);
      onDone();
    } catch (e) {
      setErr((e as ApiError).message ?? 'Mở khóa thất bại.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={!!horse} onClose={onClose} icon="unlock" tone="brand" busy={busy} busyLabel="Đang mở khóa…" width={560}
      title={`Mở khóa huấn luyện ${horse?.name ?? ''}`} sub={horse?.lock ? `Khóa từ ${horse.lock.at}: ${horse.lock.reason}. Điều kiện: ${horse.lock.review}` : undefined}
      confirmLabel="Mở khóa" onConfirm={save}>
      {err && <Callout tone="danger" style={{ marginBottom: 14 }}>{err}</Callout>}
      <ReasonField id="ul-note" label="Đánh giá đủ điều kiện y tế" value={note} onChange={setNote} placeholder="VD: Hết sưng, đi lại bình thường, test chạy nhẹ không đau." minHeight={72} />
      <Callout tone="info" style={{ marginTop: 14 }}>Giáo án đang tạm dừng vẫn giữ nguyên — HLV trưởng quyết định khi nào tập lại.</Callout>
    </Dialog>
  );
};
