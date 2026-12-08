import React from 'react';
import { readingIssue, type TrainingSession } from '../../api/trainerApi';
import { Badge, Panel } from '../../components/ui/Ht';
import { isSegmented, metres, nextSegment, segmentLabel, segmentRange } from './segments';

export const SegmentTrack: React.FC<{ session: TrainingSession }> = ({ session: s }) => {
  if (!isSegmented(s)) return null;
  const next = nextSegment(s);
  const open = s.status === 'IN_PROGRESS' || s.status === 'RESUMED';
  return (
    <Panel title={`${s.segments?.length ?? 0} đoạn đường`} sub={`Tổng ${metres(s.totalDistanceM ?? 0)}${s.targetSpeedKmh ? ` · tốc độ mục tiêu ${s.targetSpeedKmh} km/h` : ''}`}>
      <ol className="ht-panel__body" data-testid="segment-track" style={{ listStyle: 'none', margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
        {(s.segments ?? []).map((x) => {
          const reading = s.readings.find((r) => r.segmentNo === x.segmentNo);
          const current = open && next?.segmentNo === x.segmentNo;
          const issue = reading ? readingIssue(reading, s.thresholds) : '';
          return (
            <li key={x.segmentNo} data-testid={`segment-${x.segmentNo}`} style={{ border: `1px solid ${current ? 'var(--primary-light)' : 'var(--border)'}`, borderRadius: 'var(--radius-md)', padding: 12, display: 'grid', gap: 4, fontSize: 13, alignContent: 'start' }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <b>Đoạn {segmentLabel(x)}</b>
                <Badge tone={x.recorded ? (issue ? 'danger' : 'success') : current ? 'info' : 'neutral'} plain>{x.recorded ? (issue || 'Đã đo') : current ? 'Đang chờ đo' : 'Chưa đo'}</Badge>
              </span>
              <span className="ht-mono">{segmentRange(x)}</span>
              {reading && <span>{reading.hr} bpm · {reading.speed} km/h</span>}
            </li>
          );
        })}
      </ol>
    </Panel>
  );
};
