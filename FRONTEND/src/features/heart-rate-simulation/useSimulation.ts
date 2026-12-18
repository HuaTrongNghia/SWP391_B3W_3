import { useCallback, useEffect, useRef, useState } from 'react';
import type { Actor } from '../../api/managerApi';
import type { TrainingSession } from '../../api/trainerApi/types';
import { TICK_MS, exceedsLimit, generateSample, isOneExceedBeforeAlert, type SimMode } from './engine';
import { holdReading } from './heldReading';
import { isStandingStill, runStageOf } from './runGate';
import { simulationApi, type SimApi } from './simulationApi';

const isRunning = (s: TrainingSession) => s.status === 'IN_PROGRESS' || s.status === 'RESUMED';
const phaseKey = (s: TrainingSession) => `${s.decision?.type ?? ''}|${s.decision?.at ?? ''}|${s.adjustmentCount ?? 0}|${s.status === 'COMPLETED' || s.status === 'STOPPED'}`;

export const useSimulation = (session: TrainingSession, actor: Actor, onChange: () => void, api: SimApi = simulationApi) => {
  const sessionRef = useRef(session);
  const inFlight = useRef(false);
  const exceedRef = useRef<string | null>(null);
  const recoveryRef = useRef<string | null>(null);
  const [exceedKey, setExceedKey] = useState<string | null>(null);
  const exceeding = exceedKey === phaseKey(session);
  const [error, setError] = useState('');

  useEffect(() => { sessionRef.current = session; }, [session]);

  const total = session.totalDistanceM ?? 0;
  const distanceDone = total > 0 && (session.distanceCoveredM ?? 0) >= total;
  const active = !!session.simulated && !isStandingStill(runStageOf(session)) && (session.status === 'PAUSED_PENDING_TRAINER' || (isRunning(session) && (!distanceDone || !!session.recoveryState || exceeding)));

  const tick = useCallback(async () => {
    if (inFlight.current || isStandingStill(runStageOf(sessionRef.current))) return;
    inFlight.current = true;
    try {
      const current = sessionRef.current;
      const key = phaseKey(current);
      const asRecovery = recoveryRef.current === key;
      const standing = current.status === 'PAUSED_PENDING_TRAINER';
      const mode: SimMode = current.recoveryState || asRecovery ? 'recovery' : standing ? 'standing' : exceedRef.current === key ? 'exceed' : 'normal';
      const sample = generateSample(current, mode, current.readings[current.readings.length - 1]);
      if (!asRecovery && isOneExceedBeforeAlert(current) && exceedsLimit(current, sample)) holdReading(current, sample);
      else sessionRef.current = await api.addReading(current, sample, actor, asRecovery);
      setError('');
      onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không gửi được số đo mô phỏng.');
    } finally {
      inFlight.current = false;
    }
  }, [actor, onChange, api]);

  useEffect(() => {
    if (!active) return undefined;
    const id = window.setInterval(() => { void tick(); }, TICK_MS);
    return () => window.clearInterval(id);
  }, [active, tick]);

  const demoExceed = () => {
    exceedRef.current = phaseKey(sessionRef.current);
    setExceedKey(exceedRef.current);
  };
  const demoRecovery = async () => {
    exceedRef.current = null;
    setExceedKey(null);
    recoveryRef.current = phaseKey(sessionRef.current);
    sessionRef.current = await api.startRecovery(sessionRef.current);
    onChange();
  };
  const resumeTraining = async () => {
    sessionRef.current = await api.resumeTraining(sessionRef.current, actor);
    recoveryRef.current = null;
    onChange();
  };

  return { active, distanceDone, exceeding, error, demoExceed, demoRecovery, resumeTraining };
};
