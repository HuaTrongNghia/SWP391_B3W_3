import { useEffect, useState } from 'react';

export const useSecondsLeft = (expireAt?: string) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!expireAt) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [expireAt]);
  return expireAt ? Math.max(0, Math.floor((Date.parse(expireAt) - now) / 1000)) : null;
};
