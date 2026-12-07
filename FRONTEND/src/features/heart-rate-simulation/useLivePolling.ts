import { useEffect, useState } from 'react';

export const useLivePolling = (active: boolean, reload: () => void, everyMs = 2000) => {
  useEffect(() => {
    if (!active) return undefined;
    const id = window.setInterval(reload, everyMs);
    return () => window.clearInterval(id);
  }, [active, reload, everyMs]);
};

export const useNow = (active: boolean) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
};
