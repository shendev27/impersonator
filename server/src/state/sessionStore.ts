import { randomUUID } from 'crypto';

export interface Session {
  playerId: string;
  displayName: string;
  token: string;
  createdAt: number;
}

// token → Session
const sessions = new Map<string, Session>();

export function createSession(displayName: string): Session {
  const session: Session = {
    playerId: randomUUID(),
    token: randomUUID(),
    displayName,
    createdAt: Date.now(),
  };
  sessions.set(session.token, session);
  return session;
}

export function getSession(token: string): Session | undefined {
  return sessions.get(token);
}

export function deleteSession(token: string): void {
  sessions.delete(token);
}
