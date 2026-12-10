import type { AlertStatus, SimSummary, TrainingAlert } from '../../api/trainerApi/types';

interface BeAlert { alertId?: number | string; id?: number | string; exceedCount?: number; heartRateBpm?: number; speedKmh?: number | string; status?: string; createdAt?: string | null }
export interface BeSimulation {
  status?: string; simulated?: boolean | null; consecutiveExceedCount?: number | null; trainerDeadline?: string | null; pausedAt?: string | null;
  recoveryState?: string | null; distanceCoveredM?: number | string | null;
  alerts?: BeAlert[] | null; adjustments?: unknown[] | null; recoveryDurationSeconds?: number | null; summary?: SimSummary | null;
  readings?: { simulated?: boolean | null; isRecovery?: boolean | null }[] | null;
  recovery?: { simulated?: boolean | null }[] | null;
  canGroomStop?: boolean | null; stoppedBy?: string | null; stopCaseCode?: string | null;
}

const hhmm = (v?: string | null) => (v ? v.slice(11, 16) || v.slice(0, 5) : '');
const ALERT_STATUS: AlertStatus[] = ['UNSEEN', 'ACKNOWLEDGED', 'RESOLVED'];

const stoppedByOf = (v?: string | null) => {
  const who = (v ?? '').toUpperCase();
  return who === 'GROOM' ? 'GROOM' as const : who === 'TRAINER' ? 'TRAINER' as const : null;
};

export const simulationFromBe = (s: BeSimulation) => {
  const simulated = !!s.simulated || !!s.readings?.some((r) => r.simulated) || !!s.recovery?.some((r) => r.simulated);
  if (!simulated) return {};
  const recovery = (s.recoveryState ?? '').toUpperCase();
  const alerts: TrainingAlert[] = (s.alerts ?? []).map((a, i) => ({
    id: String(a.alertId ?? a.id ?? i + 1), count: a.exceedCount ?? 0, hr: a.heartRateBpm ?? 0, speed: Number(a.speedKmh ?? 0), at: hhmm(a.createdAt),
    status: ALERT_STATUS.find((x) => x === (a.status ?? '').toUpperCase()) ?? 'UNSEEN',
  }));
  const deadline = s.trainerDeadline ? Date.parse(s.trainerDeadline) : NaN;
  return {
    simulated: true,
    consecutiveExceedCount: s.consecutiveExceedCount ?? 0,
    trainingAlerts: alerts,
    pausedAtMs: Number.isFinite(deadline) ? deadline - 10 * 60_000 : s.pausedAt ? Date.parse(s.pausedAt) || null : null,
    recoveryState: recovery === 'RECOVERING' ? 'RECOVERING' as const : recovery === 'RECOVERED' ? 'RECOVERED' as const : null,
    distanceCoveredM: Number(s.distanceCoveredM ?? 0),
    recoveryDurationSeconds: s.recoveryDurationSeconds ?? null,
    adjustmentCount: s.adjustments?.length ?? 0,
    summary: s.summary ?? null,
    ...(typeof s.canGroomStop === 'boolean' ? { canGroomStop: s.canGroomStop } : {}),
    stoppedBy: stoppedByOf(s.stoppedBy),
    stopCaseCode: s.stopCaseCode ?? null,
  };
};
