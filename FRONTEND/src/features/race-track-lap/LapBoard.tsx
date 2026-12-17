import React from 'react';
import { HR_TOLERANCE, minHrOf } from '../../api/trainerApi/labels';
import type { TrainingSession } from '../../api/trainerApi/types';
import { CHECKPOINT_COUNT, metresText, type LapMetric } from './lapData';

const Stat: React.FC<{ tone: 'heart' | 'speed' | 'distance'; value: string; widest: string; label: string; testId: string; danger?: boolean; children: React.ReactNode }> = ({ tone, value, widest, label, testId, danger, children }) => (
  <div className="ht-lap__stat" data-tone={tone}>
    <i aria-hidden="true">{children}</i>
    <dt>{label}</dt>
    <dd data-danger={danger || undefined}><span data-testid={testId}>{value}</span><span className="ht-lap__widest" aria-hidden="true">{widest}</span></dd>
  </div>
);

const LEGEND: { key: string; label: string; mark: React.ReactNode; testId?: string }[] = [
  { key: 'hr', label: 'Nhịp tim (bpm, trục trái)', testId: 'live-hr-legend-hr', mark: <svg width="22" height="10"><path d="M0 5h22" stroke="#2f74c0" strokeWidth="3" /></svg> },
  { key: 'speed', label: 'Tốc độ (km/h, trục phải)', testId: 'live-hr-legend-speed', mark: <svg width="22" height="10"><path d="M0 5h22" stroke="#7446a8" strokeWidth="2.5" strokeDasharray="5 3" /></svg> },
  { key: 'alert', label: 'Vùng cảnh báo', mark: <svg width="14" height="14"><rect x="1" y="1" width="12" height="12" rx="3" fill="#fbdfe2" stroke="#d92d4a" /></svg> },
  { key: 'over', label: 'Vượt ngưỡng', mark: <svg width="13" height="13"><circle cx="6.5" cy="6.5" r="6" fill="#d8203c" /></svg> },
];

export const LapBoard: React.FC<{ session: TrainingSession; metric: LapMetric; passed: number; shownM: number; total: number; children: React.ReactNode }> = ({ session, metric, passed, shownM, total, children }) => {
  const { thresholds } = session;
  const minHr = minHrOf(thresholds);
  return (
    <div className="ht-lap__board" data-testid="live-hr-section">
      <dl className="ht-lap__stats">
        <Stat tone="heart" testId="lap-hr" value={`${metric.hr} bpm`} widest="000 bpm" label={`Ngưỡng trên (${thresholds.hr})`} danger={metric.issue}>
          <svg viewBox="0 0 24 24" fill="#e02f45"><path d="M12 21.200C5 16 1.8 12.3 1.8 8.300A5.4 5.4 0 0 1 12 5.800a5.4 5.4 0 0 1 10.2 2.500c0 4-3.2 7.7-10.2 12.900z" /></svg>
        </Stat>
        <Stat tone="speed" testId="lap-speed" value={`${metric.speed} km/h`} widest="00.0 km/h" label="Tốc độ (km/h)">
          <svg viewBox="0 0 24 24" fill="none" stroke="#6a35b5" strokeWidth="2" strokeLinecap="round"><path d="M5.5 19a9.5 9.5 0 1 1 13 0M12 14l4.2-5.200M4.8 12.500h1.500M12 5v1.500M17.7 12.500h1.5" /><circle cx="12" cy="14" r="1.6" fill="#6a35b5" /></svg>
        </Stat>
        <Stat tone="distance" testId="lap-progress" value={`${passed}/${CHECKPOINT_COUNT} điểm · ${metresText(Math.min(shownM, total))} / ${metresText(total)}`} widest={`${CHECKPOINT_COUNT}/${CHECKPOINT_COUNT} điểm · ${metresText(total)} / ${metresText(total)}`.replace(/\d/g, '0')} label="Khoảng cách">
          <svg viewBox="0 0 24 24" fill="none" stroke="#1f9d6c" strokeWidth="2.2" strokeLinecap="round"><path d="M6 17.500c1-5 4-1 6.5-3.500S11 7 17.5 6.5" /><circle cx="5.8" cy="18" r="2.7" fill="#1f9d6c" /><circle cx="18" cy="6.2" r="2.7" fill="#1f9d6c" /></svg>
        </Stat>
      </dl>
      <div className="ht-lap__chart">
        <h3>Biểu đồ nhịp tim và tốc độ thời gian thực</h3>
        <p>Dải an toàn: {Math.max(20, minHr - HR_TOLERANCE)} – {thresholds.hr} bpm (Ngưỡng dưới {minHr} bpm, dung sai {HR_TOLERANCE} bpm) · Số trên biểu đồ là số điểm cờ trên sân</p>
        <ul className="ht-lap__keys">{LEGEND.map((l) => <li key={l.key} data-testid={l.testId}>{l.mark}{l.label}</li>)}</ul>
        {children}
      </div>
    </div>
  );
};
