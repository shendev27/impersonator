// Per-room phase timers. One active timer per room at most.
const phaseTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function schedulePhaseTimer(code: string, ms: number, callback: () => void): void {
  clearPhaseTimer(code);
  phaseTimers.set(code, setTimeout(callback, Math.max(0, ms)));
}

export function clearPhaseTimer(code: string): void {
  const t = phaseTimers.get(code);
  if (t !== undefined) {
    clearTimeout(t);
    phaseTimers.delete(code);
  }
}
