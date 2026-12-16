import type { Reading } from '../../api/trainerApi/types';

export interface LapPosition { metres: number; total: number; replaying: boolean }

const metresOf = (r: Reading) => r.distanceM ?? r.segmentEndM ?? null;

export const cursorIndex = (readings: Reading[], { metres, total }: LapPosition): number => {
  const training = readings.filter((r) => !r.recovery);
  const last = Math.max(training.length - 1, 0);
  const marks = training.map(metresOf);
  if (!training.length || marks.some((m) => m === null)) return total ? Math.min(1, metres / total) * last : last;
  const next = marks.findIndex((m) => (m as number) > metres);
  if (next === -1) return last;
  if (next === 0) return 0;
  const from = marks[next - 1] as number;
  return next - 1 + (metres - from) / ((marks[next] as number) - from);
};

export const valueAt = (values: number[], index: number) => {
  const low = Math.floor(index);
  const high = Math.min(values.length - 1, low + 1);
  return values[low] + (values[high] - values[low]) * (index - low);
};
