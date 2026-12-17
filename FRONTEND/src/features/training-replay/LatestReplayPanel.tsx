import React from 'react';
import type { TrainingSession } from '../../api/trainerApi/types';
import { LiveHrChart } from '../heart-rate-simulation';
import { RaceTrackLap } from '../race-track-lap';
import { hasReplay } from './hasReplay';

export const LatestReplayPanel: React.FC<{ history: TrainingSession[] }> = ({ history }) => {
  const latest = history.find(hasReplay);
  if (!latest) return null;
  return (
    <div data-testid={`latest-replay-${latest.id}`}>
      <RaceTrackLap key={latest.id} session={latest} title={`Sân đua mô phỏng · phiên tập gần nhất ${latest.date} ${latest.time}`} timeChart={<LiveHrChart session={latest} bare />} />
    </div>
  );
};
