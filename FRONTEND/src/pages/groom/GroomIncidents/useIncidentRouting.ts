import { useEffect, useState } from 'react';
import { groomApi, type IncidentRouting } from '../../../api/groomApi';

export const useIncidentRouting = (horseId: string) => {
  const [state, setState] = useState<{ horseId: string; routing: IncidentRouting | null; error: string }>({ horseId: '', routing: null, error: '' });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!horseId) return;
    let alive = true;
    groomApi.getIncidentRouting(horseId).then(
      (routing) => { if (alive) setState({ horseId, routing, error: '' }); },
      (e: Error) => { if (alive) setState({ horseId, routing: null, error: e.message }); },
    );
    return () => { alive = false; };
  }, [horseId, tick]);
  const current = state.horseId === horseId ? state : null;
  return { routing: current?.routing ?? null, error: current?.error ?? '', loading: !!horseId && !current, refresh: () => setTick((t) => t + 1) };
};
