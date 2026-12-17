import type { TrainingSession } from '../../api/trainerApi/types';

const FINISHED = ['COMPLETED', 'STOPPED'];
const MIN_READINGS = 2;

export const isFinishedSession = (s: TrainingSession) => FINISHED.includes(s.status) && !s.cancelled;
export const hasReplay = (s: TrainingSession) => isFinishedSession(s) && s.readings.filter((r) => !r.recovery).length >= MIN_READINGS;
