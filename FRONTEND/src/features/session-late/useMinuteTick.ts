import { useEffect, useState } from 'react';
import { USE_BACKEND } from '../../api/beClient';

export const useMinuteTick = () => {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!USE_BACKEND) return undefined;
    const timer = window.setInterval(() => setTick((n) => n + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return tick;
};
