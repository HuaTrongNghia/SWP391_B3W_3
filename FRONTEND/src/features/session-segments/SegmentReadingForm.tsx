import React, { useState } from 'react';
import type { Segment } from '../../api/trainerApi';
import { Icon } from '../../components/ui/Icon';
import { segmentLabel, segmentRange } from './segments';

const toNumber = (v: string) => (v.trim() ? Number(v.replace(',', '.')) : NaN);

export const SegmentReadingForm: React.FC<{ segment: Segment; total: number; busy: boolean; onSubmit: (v: { segmentNo: number; hr: number; speed: number }) => Promise<boolean> }> = ({ segment, total, busy, onSubmit }) => {
  const [hr, setHr] = useState('');
  const [speed, setSpeed] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({ segmentNo: segment.segmentNo, hr: toNumber(hr), speed: toNumber(speed) });
  };
  return (
    <form className="ht-reading-form" onSubmit={submit} data-testid="segment-reading-form">
      <div className="ht-field"><span className="ht-label">Đoạn {segmentLabel(segment)} · {segment.segmentNo}/{total}</span><span className="ht-mono" data-testid="segment-current" style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>{segmentRange(segment)}</span></div>
      <div className="ht-field"><label className="ht-label" htmlFor="rd-hr">Nhịp tim (bpm)</label><input id="rd-hr" data-testid="segment-hr-input" className="ht-input" inputMode="numeric" value={hr} onChange={(e) => setHr(e.target.value)} placeholder="VD: 135" /></div>
      <div className="ht-field"><label className="ht-label" htmlFor="rd-sp">Tốc độ (km/h)</label><input id="rd-sp" data-testid="segment-speed-input" className="ht-input" inputMode="decimal" value={speed} onChange={(e) => setSpeed(e.target.value)} placeholder="VD: 25.5" /></div>
      <button type="submit" className="ht-btn ht-btn--primary" data-testid="segment-submit" disabled={busy}><Icon name="pulse" size={16} />Ghi chỉ số</button>
    </form>
  );
};
