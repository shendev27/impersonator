import type { Room, GameSettings } from '@imposter/shared';
import { generateRoomCode } from '../util/codes';
import { logger } from '../util/logger';

export const MAX_PLAYERS = 10;

const DEFAULT_SETTINGS: GameSettings = {
  packId: 'pack-everyday',
  imposterMode: 'no_word',
  discussionSeconds: 120,
  votingSeconds: 60,
};

// code → Room (all live state lives here)
const rooms = new Map<string, Room>();

export function createRoom(hostId: string, settingsOverride?: Partial<GameSettings>): Room {
  let code!: string;
  for (let i = 0; i <= 10; i++) {
    if (i === 10) throw new Error('Cannot generate a unique room code');
    code = generateRoomCode();
    if (!rooms.has(code)) break;
  }

  const now = Date.now();
  const room: Room = {
    code,
    hostId,
    players: {},
    phase: 'lobby',
    roundNumber: 1,
    settings: { ...DEFAULT_SETTINGS, ...settingsOverride },
    currentWordPair: null,
    phaseEndsAt: null,
    chatLog: [],
    lastResult: null,
    createdAt: now,
    lastActivityAt: now,
  };

  rooms.set(code, room);
  logger.info(`Room created: ${code}`);
  return room;
}

export function getRoom(code: string): Room | undefined {
  return rooms.get(code);
}

export function updateRoom(room: Room): void {
  rooms.set(room.code, { ...room, lastActivityAt: Date.now() });
}

export function deleteRoom(code: string): void {
  rooms.delete(code);
  logger.info(`Room deleted: ${code}`);
}

/** Sweeps rooms inactive for 30 min. Runs every 5 min. Unref'd so it won't block process exit. */
export function startIdleSweeper(): void {
  const IDLE_MS = 30 * 60 * 1000;
  setInterval(() => {
    const cutoff = Date.now() - IDLE_MS;
    for (const [code, room] of rooms) {
      if (room.lastActivityAt < cutoff) deleteRoom(code);
    }
  }, 5 * 60 * 1000).unref();
}
