import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ProjectedRoom } from '@imposter/shared';

// ── Session (persisted) ──────────────────────────────────────────────────────

interface SessionState {
  playerId: string | null;
  token: string | null;
  displayName: string | null;
  roomCode: string | null;
  setSession: (s: { playerId: string; token: string; displayName: string }) => void;
  setRoomCode: (code: string | null) => void;
  clearSession: () => void;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      playerId: null,
      token: null,
      displayName: null,
      roomCode: null,
      setSession: (s) => set(s),
      setRoomCode: (roomCode) => set({ roomCode }),
      clearSession: () =>
        set({ playerId: null, token: null, displayName: null, roomCode: null }),
    }),
    { name: 'imposter-session' },
  ),
);

// ── Room (from WebSocket) ────────────────────────────────────────────────────

interface RoomState {
  room: ProjectedRoom | null;
  voteUpdate: { votedCount: number; totalNeeded: number } | null;
  error: string | null;
  setRoom: (room: ProjectedRoom) => void;
  setVoteUpdate: (v: { votedCount: number; totalNeeded: number }) => void;
  setError: (msg: string | null) => void;
  clearRoom: () => void;
}

export const useRoomStore = create<RoomState>()((set) => ({
  room: null,
  voteUpdate: null,
  error: null,
  setRoom: (room) => set({ room }),
  setVoteUpdate: (voteUpdate) => set({ voteUpdate }),
  setError: (error) => set({ error }),
  clearRoom: () => set({ room: null, voteUpdate: null, error: null }),
}));
