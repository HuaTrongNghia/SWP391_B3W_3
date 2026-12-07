import React from 'react';
import { phaseDistance, phaseSpeed, trackLabel, type Horse, type PlanPhase } from '../../../api/trainerApi';
import { Icon } from '../../../components/ui/Icon';
import { Badge, Busy, Callout, Panel } from '../../../components/ui/Ht';
import type { PhaseDraft } from './templates';

export const PlanSummary: React.FC<{ name: string; horse?: Horse; type: string; startDate: string; startTime: string; endDate: string; endTime: string; phase: PhaseDraft; busy: boolean; disabled: boolean; block: string | null; editing?: boolean }> = ({ name, horse, type, startDate, startTime, endDate, endTime, phase, busy, disabled, block, editing }) => {
  const shown: PlanPhase = { ...phase, no: 1, trackType: phase.trackType || null };
  const day = (v: string) => v.split('-').reverse().join('/') || '—';
  return (
    <>
      <Panel as="h3" title="Tóm tắt giáo án">
        <div className="ht-panel__body">
          <dl className="ht-kv">
            <dt>Tên giáo án</dt><dd>{name || <i style={{ color: 'var(--muted)', fontWeight: 400 }}>chưa đặt tên</i>}</dd>
            <dt>Ngựa</dt><dd>{horse ? horse.name : '—'}</dd>
            <dt>Loại</dt><dd>{type || <i style={{ color: 'var(--muted)', fontWeight: 400 }}>chưa chọn</i>}</dd>
            <dt>Đường tập</dt><dd data-testid="plan-summary-track">{trackLabel(phase.trackType) || <i style={{ color: 'var(--muted)', fontWeight: 400 }}>chưa chọn</i>}</dd>
            <dt>Bắt đầu</dt><dd className="ht-mono"><span>{day(startDate)}</span>{startTime && <span data-testid="plan-summary-start-time" style={{ color: 'var(--muted)' }}> {startTime}</span>}</dd>
            <dt>Kết thúc</dt><dd className="ht-mono"><span data-testid="plan-summary-end">{day(endDate)}</span>{endTime && <span data-testid="plan-summary-end-time" style={{ color: 'var(--muted)' }}> {endTime}</span>}</dd>
            <dt>Tốc độ mục tiêu</dt><dd data-testid="plan-summary-speed">{phaseSpeed(shown)}</dd>
            <dt>Quãng đường</dt><dd data-testid="plan-summary-distance">{phaseDistance(shown)}</dd>
            <dt>Cường độ</dt><dd><Badge tone={phase.intensity === 'Cao' ? 'danger' : phase.intensity === 'Vừa' ? 'warning' : 'success'} plain>{phase.intensity}</Badge></dd>
          </dl>
          <button type="submit" className="ht-btn ht-btn--primary ht-btn--block" data-testid="plan-save" style={{ marginTop: 16 }} disabled={busy || disabled} aria-busy={busy || undefined}>
            <Busy busy={busy} label="Đang lưu…"><Icon name="check" />{editing ? 'Lưu điều chỉnh' : 'Lưu giáo án'}</Busy>
          </button>
          {block && <p className="ht-error" style={{ marginTop: 10 }}><Icon name="lock" /><span>{block}</span></p>}
        </div>
      </Panel>
      <Callout tone="info">
        {editing
          ? 'Mã phu có buổi của giáo án này sẽ nhận thông báo điều chỉnh. Buổi đã xếp phải nằm trong khoảng ngày mới.'
          : <>Thông số áp dụng theo đúng ngày giờ bắt đầu đến ngày giờ kết thúc. Sau khi lưu, vào <b>Lịch tập</b> để phân công phiên cho Mã phu.</>}
      </Callout>
    </>
  );
};
