import React from 'react';
import { readingIssue } from '../../api/trainerApi/labels';
import type { TrainingSession } from '../../api/trainerApi/types';
import { Badge } from '../../components/ui/Ht';
import { isSegmented, readingSegmentLabel, segmentRange } from '../session-segments';

const LATEST_SIMULATED = 12;

export const ReadingsTable: React.FC<{ session: TrainingSession }> = ({ session: s }) => {
  const segmented = isSegmented(s);
  const rows = (s.simulated ? s.readings.slice(-LATEST_SIMULATED) : s.readings).slice().reverse();
  const recovery = (s.recovery ?? []).slice().reverse();
  const issue = (r: TrainingSession['readings'][number]) => readingIssue(r, s.thresholds);
  return (
    <div className="ht-readings" data-testid="readings-table">
      <p className="ht-lap__note">
        {s.simulated ? `${rows.length} số đo gần nhất / ${s.readings.length}` : `${s.readings.length} số đo`} · mới nhất ở trên
      </p>
      <div className="ht-readings__scroll">
        <div className="ht-table-scroll">
          <table className="ht-table ht-readings__table">
            <thead><tr><th>{segmented ? 'Đoạn · giờ đo' : 'Giờ đo'}</th><th>Nhịp tim</th><th>Tốc độ</th><th>Đánh giá</th></tr></thead>
            <tbody>
              {recovery.map((r, i) => (
                <tr key={`h${i}`}>
                  <td className="ht-mono">{r.t}</td><td className="ht-mono">{r.hr} bpm</td><td>—</td>
                  <td><Badge tone={issue(r) ? 'danger' : 'info'} plain>{issue(r) ? `Hồi phục: ${issue(r)}` : 'Đo hồi phục'}</Badge></td>
                </tr>
              ))}
              {rows.map((r, i) => (
                <tr key={`r${i}`} data-testid={r.segmentNo ? `reading-segment-${r.segmentNo}` : undefined}>
                  <td className="ht-mono">
                    {r.segmentNo ? <>Đoạn {readingSegmentLabel(r)}<small>{segmentRange({ fromM: r.segmentStartM ?? 0, toM: r.segmentEndM ?? 0 })} · {r.t}</small></> : r.t}
                  </td>
                  <td className="ht-mono" style={issue(r) ? { color: 'var(--danger)', fontWeight: 700 } : undefined}>{r.hr} bpm</td>
                  <td className="ht-mono">{r.speed} km/h</td>
                  <td>{r.recovery ? <Badge tone="info" plain>Hồi phục</Badge> : <Badge tone={issue(r) ? 'danger' : 'success'} plain>{issue(r) || 'Trong ngưỡng'}</Badge>}</td>
                </tr>
              ))}
              {!s.readings.length && !recovery.length && <tr><td colSpan={4} className="ht-empty">Chưa có số liệu.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
