async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { message?: string };
    throw new Error(err.message ?? res.statusText);
  }
  return res.json() as Promise<T>;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { error?: string };
    throw new Error(err.error ?? res.statusText);
  }
  return res.json() as Promise<T>;
}

export interface SessionResponse {
  playerId: string;
  token: string;
  displayName: string;
}

export interface RoomSummary {
  code: string;
  playerCount: number;
  phase: string;
  joinable: boolean;
}

export interface Pack {
  id: string;
  name: string;
  category: string;
  isDefault: boolean;
}

export const apiCreateSession = (displayName: string) =>
  post<SessionResponse>('/session', { displayName });

export const apiCreateRoom = (token: string) =>
  post<{ code: string }>('/rooms', { token });

export const apiGetRoom = (code: string) =>
  get<RoomSummary>(`/rooms/${code}`);

export const apiGetPacks = () =>
  get<{ packs: Pack[] }>('/packs');
