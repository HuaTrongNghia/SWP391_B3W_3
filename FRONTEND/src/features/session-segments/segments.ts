import type { MonitoringStatus, Reading, Segment, TrainingSession } from '../../api/trainerApi/types';

export const MONITORING_LABEL: Record<MonitoringStatus, [string, 'neutral' | 'success' | 'danger' | 'info']> = {
  NO_READINGS: ['Chưa có số đo', 'neutral'], NORMAL: ['Trong ngưỡng', 'success'], EXCEEDED: ['Vượt ngưỡng', 'danger'], RECOVERED: ['Hồi phục', 'info'],
};

type SegmentState = Pick<TrainingSession, 'totalDistanceM' | 'segments'>;

export const isSegmented = (s: SegmentState) => s.totalDistanceM != null;
export const nextSegment = (s: SegmentState) => (s.segments ?? []).find((x) => !x.recorded);
export const allSegmentsRecorded = (s: SegmentState) => isSegmented(s) && !!s.segments?.length && s.segments.every((x) => x.recorded);
export const coveredDistance = (s: SegmentState) => (s.segments ?? []).filter((x) => x.recorded).reduce((max, x) => Math.max(max, x.toM), 0);
export const metres = (v: number) => `${v.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} m`;
export const segmentLabel = (x: Pick<Segment, 'segmentNo' | 'label'>) => x.label?.trim() || String(x.segmentNo);
export const readingSegmentLabel = (r: Pick<Reading, 'segmentNo' | 'segmentLabel'>) => r.segmentLabel?.trim() || (r.segmentNo ? String(r.segmentNo) : '');
export const segmentRange = (x: Pick<Segment, 'fromM' | 'toM'>) => `${metres(x.fromM)} – ${metres(x.toM)}`;
