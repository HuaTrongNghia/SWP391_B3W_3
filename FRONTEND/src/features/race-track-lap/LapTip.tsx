import React from 'react';
import { Badge } from '../../components/ui/Ht';
import { metresText, type LapPoint } from './lapData';

export const LapTip: React.FC<{ point: LapPoint; reached: boolean; testId: string }> = ({ point: p, reached, testId }) => (
  <div className="ht-lap__tip" role="tooltip" data-testid={testId}>
    <b>{p.label} · {metresText(p.toM)}</b>
    {reached && (p.start || p.reading) ? (
      <>
        <span>{p.start ? 'Xuất phát' : <>Thời điểm: <strong>{p.reading?.t}</strong></>}</span>
        <span>Nhịp tim: <strong>{p.hr} bpm</strong></span>
        <span>Tốc độ: <strong>{p.speed} km/h</strong></span>
        {!p.start && <span>Đoạn đường: {metresText(p.fromM)} – {metresText(p.toM)}</span>}
        {!p.start && <Badge tone={p.issue ? 'danger' : 'success'} plain>{p.issue || 'Trong ngưỡng'}</Badge>}
      </>
    ) : <span>Ngựa chưa chạy qua điểm này.</span>}
  </div>
);
