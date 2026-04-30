const RECONNECT_WINDOW_MS = 60_000;
const timers = new Map<string, ReturnType<typeof setTimeout>>();

export function scheduleReconnectExpiry(playerId: string, onExpired: () => void): void {
  cancelReconnectTimer(playerId);
  timers.set(playerId, setTimeout(onExpired, RECONNECT_WINDOW_MS));
}

export function cancelReconnectTimer(playerId: string): void {
  const t = timers.get(playerId);
  if (t !== undefined) {
    clearTimeout(t);
    timers.delete(playerId);
  }
}
