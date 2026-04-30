import { useState, useEffect } from 'react';

export function useCountdown(endsAt: number | null): number {
  const [remaining, setRemaining] = useState(
    endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : 0,
  );

  useEffect(() => {
    if (!endsAt) { setRemaining(0); return; }

    const tick = () => {
      const secs = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setRemaining(secs);
    };
    tick();

    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [endsAt]);

  return remaining;
}
