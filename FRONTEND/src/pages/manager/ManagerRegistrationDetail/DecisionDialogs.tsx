import React, { useEffect, useState } from 'react';
import { USE_BACKEND } from '../../../api/beClient';
import { http } from '../../../api/http';
import { managerApi, Registration } from '../../../api/managerApi';
import { useActor } from '../../../auth/AuthContext';
import { useAction } from '../../../hooks/useAction';
import { Callout, Dialog, ReasonField, useToast } from '../../../components/ui/Ht';
import { TrainerSelect, assignApprovedHorse, ensureTrainerFree, loadTrainerSlots, trainerProblem, type TrainerSlot } from '../../../features/approve-trainer';
import { zoneLabel } from '../../../features/zone-label';

type Check = Registration['checklist'][number];
export interface ApprovalResult { note: string; trainerName?: string; assignError?: string }
interface FreeStall { id: string; beId: number; zone: string; horseId: string | null; status: string }

export const ApproveDialog: React.FC<{ reg: Registration; checks: Check[]; onClose: () => void; onDone: (result: ApprovalResult) => void }> = ({ reg, checks, onClose, onDone }) => {
  const actor = useActor();
  const toast = useToast();
  const { busy, error, run } = useAction();
  const [note, setNote] = useState('');
  const [stalls, setStalls] = useState<FreeStall[]>([]);
  const [stallId, setStallId] = useState('');
  const [trainers, setTrainers] = useState<TrainerSlot[] | null>(null);
  const [trainersFailed, setTrainersFailed] = useState(false);
  const [trainerId, setTrainerId] = useState('');
  const trainer = trainers?.find((t) => t.id === trainerId);
  useEffect(() => { loadTrainerSlots().then(setTrainers, () => setTrainersFailed(true)); }, []);
  useEffect(() => {
    if (!USE_BACKEND) return;
    http.get<FreeStall[]>('/stalls').then(({ data }) => setStalls(data.filter((s) => !s.horseId && s.status === 'CLEAN' && s.beId)));
  }, []);
  const confirm = async () => {
    const stall = stalls.find((s) => String(s.beId) === stallId);
    if (USE_BACKEND && !stall) { await run(() => Promise.reject(new Error('Chọn chuồng để cấp cho ngựa.')), ''); return; }
    const picked = stall ? { id: stall.beId, code: stall.id } : undefined;
    const approved = await run(async () => {
      if (trainer) await ensureTrainerFree(trainer.id);
      await managerApi.approveRegistration(reg, checks, note, actor, picked);
    });
    if (!approved) return;
    if (!trainer) {
      toast(`Đã phê duyệt ${reg.id} — ${reg.horse.name} được thêm vào danh sách quản lý.`);
      onDone({ note });
      return;
    }
    let assignError: string | undefined;
    await run(() => assignApprovedHorse(reg, trainer, actor).catch((e: unknown) => { assignError = (e as Error).message || 'Không rõ nguyên nhân.'; }));
    toast(assignError ? `Đã phê duyệt ${reg.horse.name} nhưng chưa phân công được HLV.` : `Đã phê duyệt ${reg.horse.name} và phân công cho HLV ${trainer.name}.`);
    onDone({ note, trainerName: trainer.name, assignError });
  };
  return (
    <Dialog open testId="approve-registration-dialog" onClose={onClose} icon="check" tone="brand" title={`Phê duyệt ${reg.horse.name}?`}
      sub={<>Hồ sơ chuyển <span className="ht-mono">APPROVED</span>, ngựa được thêm vào danh sách quản lý và chủ ngựa nhận thông báo.</>}
      confirmLabel="Xác nhận phê duyệt" onConfirm={confirm} busy={busy} disabled={!!trainer && !!trainerProblem(trainer)}>
      {error && <Callout tone="danger" style={{ marginBottom: 14 }}>{error}</Callout>}
      {USE_BACKEND && (
        <div style={{ marginBottom: 14 }}>
          <label className="ht-label" htmlFor="ap-stall" style={{ display: 'block', marginBottom: 6 }}>Cấp chuồng<span className="ht-req">*</span></label>
          <select id="ap-stall" data-testid="approve-stall-select" className="ht-select" style={{ width: '100%' }} value={stallId} onChange={(e) => setStallId(e.target.value)}>
            <option value="">{stalls.length ? 'Chọn chuồng trống đã vệ sinh…' : 'Không còn chuồng trống đã vệ sinh (CLEAN)'}</option>
            {stalls.map((s) => <option key={s.beId} value={s.beId}>{s.id} · {zoneLabel(s.zone)}</option>)}
          </select>
        </div>
      )}
      <TrainerSelect slots={trainers} failed={trainersFailed} value={trainerId} onChange={setTrainerId} />
      <label className="ht-label" htmlFor="ap-note" style={{ display: 'block', marginBottom: 6 }}>Ghi chú (không bắt buộc)</label>
      <textarea id="ap-note" data-testid="approve-note-input" className="ht-textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="VD: Đã đối chiếu giấy tờ gốc với chủ ngựa." />
    </Dialog>
  );
};

export const RejectDialog: React.FC<{ reg: Registration; checks: Check[]; onClose: () => void; onDone: (reason: string) => void }> = ({ reg, checks, onClose, onDone }) => {
  const actor = useActor();
  const { busy, error, run } = useAction();
  const [reason, setReason] = useState('');
  const failed = checks.filter((c) => !c.passed);

  const confirm = async () => {
    if (await run(() => managerApi.rejectRegistration(reg, checks, reason.trim(), actor), `Đã từ chối ${reg.id} và gửi lý do cho chủ ngựa.`)) onDone(reason.trim());
  };

  return (
    <Dialog open testId="reject-registration-dialog" onClose={onClose} icon="x" tone="danger" danger title={`Từ chối hồ sơ ${reg.id}`} sub={`Lý do được gửi nguyên văn cho ${reg.owner.fullName} và lưu vào nhật ký. Chủ ngựa có thể chỉnh sửa và nộp lại hồ sơ.`}
      confirmLabel="Xác nhận từ chối" onConfirm={confirm} busy={busy}>
      {error && <Callout tone="danger" style={{ marginBottom: 14 }}>{error}</Callout>}
      <ReasonField id="rj-reason" label="Lý do từ chối" value={reason} placeholder="Nhập lý do từ chối" onChange={setReason} />
      {failed.length > 0 && (
        <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {failed.map((c) => (
            <button key={c.key} type="button" className="ht-badge ht-badge--neutral ht-badge--plain" style={{ cursor: 'pointer', height: 26 }}
              onClick={() => setReason((reason ? reason + '\n' : '') + `${c.label}: ${c.detail}`)}>
              + {c.label}
            </button>
          ))}
        </div>
      )}
    </Dialog>
  );
};
