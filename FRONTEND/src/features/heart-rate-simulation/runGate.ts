import { useState } from 'react';
import type { TrainingSession } from '../../api/trainerApi/types';
import { clearHeldReading, heldReadingOf } from './heldReading';

export type RunStage = 'running' | 'alert' | 'paused' | 'confirm' | 'start' | 'closed';
type GateStep = 'confirmed' | 'started';
type GateSession = Pick<TrainingSession, 'id' | 'status' | 'simulated' | 'decision' | 'adjustmentCount' | 'consecutiveExceedCount' | 'recoveryState' | 'readings'>;

const storageKey = (id: string) => `horsetrack_run_gate_${id}`;
const adjustmentKey = (s: GateSession) => `${s.adjustmentCount ?? 0}`;

const readStep = (s: GateSession): GateStep | null => {
  const [key, step] = (localStorage.getItem(storageKey(s.id)) ?? '').split('|');
  return key === adjustmentKey(s) && (step === 'confirmed' || step === 'started') ? step : null;
};
const writeStep = (s: GateSession, step: GateStep) => localStorage.setItem(storageKey(s.id), `${adjustmentKey(s)}|${step}`);

export const clearRunGate = (id: string) => {
  localStorage.removeItem(storageKey(id));
  clearHeldReading(id);
};

export const runStageOf = (s: GateSession): RunStage => {
  if (s.status === 'PAUSED_PENDING_TRAINER') return 'paused';
  if (s.status !== 'IN_PROGRESS' && s.status !== 'RESUMED') return 'closed';
  if (s.simulated && s.decision?.type === 'ADJUST_CONTINUE') {
    const step = readStep(s);
    if (step !== 'started') return step === 'confirmed' ? 'start' : 'confirm';
  }
  return heldReadingOf(s) ? 'alert' : 'running';
};

export const isStandingStill = (stage: RunStage) => stage === 'alert' || stage === 'confirm' || stage === 'start';

export const useRunGate = () => {
  const [, refresh] = useState(0);
  const move = (s: GateSession, step: GateStep) => {
    writeStep(s, step);
    refresh((n) => n + 1);
  };
  return {
    confirmAdjustment: (s: GateSession) => move(s, 'confirmed'),
    startLap: (s: GateSession) => move(s, 'started'),
  };
};
