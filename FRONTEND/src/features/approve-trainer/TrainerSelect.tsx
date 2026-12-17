import React from 'react';
import { Callout } from '../../components/ui/Ht';
import { trainerProblem, type TrainerSlot } from './trainerSlots';

type Props = { slots: TrainerSlot[] | null; failed: boolean; value: string; onChange: (id: string) => void };

export const TrainerSelect: React.FC<Props> = ({ slots, failed, value, onChange }) => {
  const picked = slots?.find((t) => t.id === value);
  const problem = picked ? trainerProblem(picked) : null;
  const placeholder = failed ? 'Không tải được danh sách HLV' : !slots ? 'Đang tải danh sách HLV…' : slots.length ? 'Chưa phân công (có thể phân công sau)' : 'Chưa có HLV nào trong hệ thống';
  return (
    <div style={{ marginBottom: 14 }}>
      <label className="ht-label" htmlFor="ap-trainer" style={{ display: 'block', marginBottom: 6 }}>Phân công Huấn luyện viên</label>
      <select id="ap-trainer" data-testid="approve-trainer-select" className="ht-select" style={{ width: '100%' }} value={value} disabled={!slots?.length} onChange={(e) => onChange(e.target.value)}>
        <option value="">{placeholder}</option>
        {slots?.map((t) => <option key={t.id} value={t.id}>{t.name} · {t.assigned}/{t.limit} ngựa{t.confirmed ? '' : ' · chưa xác nhận email'}</option>)}
      </select>
      {problem && <Callout tone="danger" testId="approve-trainer-full" style={{ marginTop: 10 }}>{problem}</Callout>}
      {picked && !problem && <Callout tone="success" testId="approve-trainer-ok" style={{ marginTop: 10 }}>HLV {picked.name} đang phụ trách {picked.assigned}/{picked.limit} con ngựa, có thể nhận thêm ngựa này.</Callout>}
    </div>
  );
};
