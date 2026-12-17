import React from 'react';
import { SESSION_LABEL } from '../../api/trainerApi';
import type { TrainingSession } from '../../api/trainerApi/types';
import { Badge, Dialog } from '../../components/ui/Ht';
import { LiveHrChart, SessionSummary } from '../heart-rate-simulation';
import { LapMetricsPanel, RaceTrackLap } from '../race-track-lap';

export const TrainingReplayDialog: React.FC<{ session: TrainingSession; onClose: () => void }> = ({ session: s, onClose }) => {
  const [label, tone] = SESSION_LABEL[s.status];
  return (
    <Dialog open onClose={onClose} icon="pulse" tone="brand" width={1240} testId="training-replay-dialog" viewOnly confirmLabel="Đóng" onConfirm={onClose}
      title={`Quá trình tập · ${s.horseName}`}
      sub={<>{s.label} · <span className="ht-mono">{s.date} {s.time}</span> · Mã phu: {s.groom} <Badge tone={tone} plain>{label}</Badge></>}>
      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'minmax(0, 1fr)' }}>
        <RaceTrackLap session={s} timeChart={<LiveHrChart session={s} bare />} />
        <SessionSummary session={s} />
        <LapMetricsPanel session={s} />
      </div>
    </Dialog>
  );
};
