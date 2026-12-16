import type { Reading, TrainingSession } from '../../api/trainerApi/types';
import { minHrOf } from '../../api/trainerApi/labels';
import { ALERT_EVERY, TICK_SECONDS, clockLabel, isOneExceedBeforeAlert, reasonsOf, segmentBounds, segmentNoAt, type SimSample } from './engine';

type HeldState = Pick<TrainingSession, 'id' | 'status' | 'simulated' | 'consecutiveExceedCount' | 'recoveryState' | 'readings'>;
interface HeldReading extends SimSample { after: number; t: string }

const storageKey = (id: string) => `horsetrack_held_reading_${id}`;

export const holdReading = (s: HeldState, sample: SimSample) => {
  const held: HeldReading = { ...sample, after: s.readings.length, t: clockLabel(Date.now()) };
  localStorage.setItem(storageKey(s.id), JSON.stringify(held));
};

export const clearHeldReading = (id: string) => localStorage.removeItem(storageKey(id));

export const heldReadingOf = (s: HeldState): HeldReading | null => {
  if (!isOneExceedBeforeAlert(s)) return null;
  try {
    const held = JSON.parse(localStorage.getItem(storageKey(s.id)) ?? 'null') as HeldReading | null;
    return held?.after === s.readings.length ? held : null;
  } catch {
    return null;
  }
};

export const withHeldReading = (s: TrainingSession): TrainingSession => {
  const held = heldReadingOf(s);
  if (!held) return s;
  const total = s.totalDistanceM ?? 0;
  const before = s.distanceCoveredM ?? 0;
  const covered = Math.min(total, Math.round((before + (held.speed * TICK_SECONDS) / 3.6) * 100) / 100);
  const segments = s.segments ?? [];
  const segment = segments.find((x) => before >= x.fromM && before < x.toM) ?? segments[segments.length - 1];
  const no = segment?.segmentNo ?? segmentNoAt(total, Math.min(before, total - 0.01));
  const bounds = segment ?? segmentBounds(total, no);
  const reading: Reading = {
    t: held.t, hr: held.hr, speed: held.speed, at: Date.now(), simulated: true, exceeded: true, alertReasons: reasonsOf(s, held), distanceM: covered,
    segmentNo: no, segmentLabel: segment?.label, segmentStartM: bounds.fromM, segmentEndM: bounds.toM, hrMin: minHrOf(s.thresholds), hrMax: s.thresholds.hr,
  };
  return {
    ...s, readings: [...s.readings, reading], distanceCoveredM: covered, consecutiveExceedCount: ALERT_EVERY,
    segments: s.segments?.map((x) => (covered >= x.toM ? { ...x, recorded: true } : x)),
  };
};
