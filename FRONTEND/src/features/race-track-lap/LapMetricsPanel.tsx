import React, { useMemo } from 'react';
import type { TrainingSession } from '../../api/trainerApi/types';
import { Panel } from '../../components/ui/Ht';
import { buildCheckpoints, CHECKPOINT_COUNT, lapComplete, metresText, summarizeLap } from './lapData';
import { ReadingsTable } from './ReadingsTable';
import './raceTrackLap.css';

export const LapMetricsPanel: React.FC<{ session: TrainingSession }> = ({ session }) => {
  const checkpoints = useMemo(() => buildCheckpoints(session), [session]);
  const finished = lapComplete(checkpoints);
  const summary = summarizeLap(checkpoints);
  return (
    <div className="ht-lap-side">
      <Panel as="h3" title={finished ? 'Kết thúc 1 vòng huấn luyện · Bảng chỉ số' : 'Bảng chỉ số'}>
        <div className="ht-panel__body ht-lap-side__body" data-testid={finished ? 'lap-summary' : 'lap-metrics'}>
          {finished && (
            <div className="ht-lap__totals ht-lap__totals--side">
              <span>Quãng đường<b>{metresText(summary.distanceM)}</b></span>
              <span>Điểm vượt ngưỡng<b>{summary.issues} / {CHECKPOINT_COUNT}</b></span>
              <span>Nhịp tim TB / cao nhất<b>{summary.avgHr} / {summary.maxHr} bpm</b></span>
              <span>Tốc độ TB / cao nhất<b>{summary.avgSpeed} / {summary.maxSpeed} km/h</b></span>
            </div>
          )}
          <ReadingsTable session={session} />
        </div>
      </Panel>
    </div>
  );
};
