import React from 'react';
import type { TrainingSession } from '../../api/trainerApi/types';
import { Badge } from '../../components/ui/Ht';
import { summarize } from './engine';

export const SessionSummary: React.FC<{ session: TrainingSession; live?: boolean }> = ({ session: s, live }) => {
  const sum = live ? summarize(s) : s.summary ?? summarize(s);
  const rows: [string, React.ReactNode][] = [
    ['Nhịp tim TB / max', <><b>{sum.avgHeartRate}</b> / <b>{sum.maxHeartRate}</b> bpm</>],
    ['Tốc độ TB / max', <><b>{sum.avgSpeed.toLocaleString('vi-VN')}</b> / <b>{sum.maxSpeed.toLocaleString('vi-VN')}</b> km/h</>],
    ['Số lần cảnh báo', <b key="a">{sum.alertCount}</b>],
    ['Thời gian hồi phục', sum.recoveryDurationSeconds != null ? `${sum.recoveryDurationSeconds} giây` : 'Không có'],
    ['Số lần điều chỉnh giáo án', <b key="d">{sum.adjustmentCount}</b>],
  ];
  return (
    <div data-testid={`session-summary-${s.id}`} style={{ display: 'grid', gap: 8 }}>
      <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 13 }}>
        <b>{live ? 'Số liệu trực tiếp' : 'Tổng hợp buổi tập'}</b>
        {sum.simulated && <Badge tone="demo" plain>Mô phỏng</Badge>}
      </span>
      <dl className="ht-kv">
        {rows.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd className="ht-mono">{v}</dd></React.Fragment>)}
      </dl>
    </div>
  );
};
