import type { MonitoringStatus, Reading, Segment } from '../../api/trainerApi/types';

const round2 = (v: number) => Math.round(v * 100) / 100;

export const mockSegments = (totalM: number, readings: Reading[]): Segment[] => {
  const done: Segment[] = readings.filter((r) => r.segmentNo).map((r) => ({ segmentNo: r.segmentNo ?? 0, fromM: r.segmentStartM ?? 0, toM: r.segmentEndM ?? 0, recorded: true }));
  const origin = done.length ? done[done.length - 1].toM : 0;
  const remaining = 3 - done.length;
  const result = [...done];
  for (let i = 1; i <= remaining; i += 1) {
    const toM = i === remaining ? totalM : round2(origin + ((totalM - origin) * i) / remaining);
    result.push({ segmentNo: result.length + 1, fromM: result.length ? result[result.length - 1].toM : 0, toM, recorded: false });
  }
  return result;
};

export const mockMonitoring = (exceeded: boolean, recovery: boolean): MonitoringStatus => (exceeded ? 'EXCEEDED' : recovery ? 'RECOVERED' : 'NORMAL');
