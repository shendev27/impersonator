import { create } from 'zustand';
import type { Room } from '@imposter/shared';

interface LocalState {
  room: Room | null;
  peekIndex: number;
  voteIndex: number;
  setRoom: (room: Room) => void;
  setPeekIndex: (i: number) => void;
  setVoteIndex: (i: number) => void;
  clearGame: () => void;
}

export const useLocalStore = create<LocalState>()((set) => ({
  room: null,
  peekIndex: 0,
  voteIndex: 0,
  setRoom: (room) => set({ room }),
  setPeekIndex: (peekIndex) => set({ peekIndex }),
  setVoteIndex: (voteIndex) => set({ voteIndex }),
  clearGame: () => set({ room: null, peekIndex: 0, voteIndex: 0 }),
}));
