import type { Server as SocketIOServer } from 'socket.io';
import { EVENTS, beginVoting, finalizeRound } from '@imposter/shared';
import type { Room } from '@imposter/shared';
import { getRoom, updateRoom } from '../state/roomStore';
import { schedulePhaseTimer, clearPhaseTimer } from './timers';
import { logger } from '../util/logger';

type Broadcast = (room: Room) => void;

/** Transitions discussion → voting and arms the voting timer. */
export function advanceToVoting(
  roomCode: string,
  io: SocketIOServer,
  broadcast: Broadcast,
): void {
  const room = getRoom(roomCode);
  if (!room || room.phase !== 'discussion') return;

  const voting = beginVoting(room, Date.now());
  updateRoom(voting);

  io.to(roomCode).emit(EVENTS.PHASE_CHANGED, { phase: voting.phase, endsAt: voting.phaseEndsAt });
  broadcast(voting);

  const ms = (voting.phaseEndsAt ?? Date.now()) - Date.now();
  schedulePhaseTimer(roomCode, ms, () => advanceToResults(roomCode, io, broadcast));
  logger.debug(`Room ${roomCode}: voting started, auto-finalize in ${ms}ms`);
}

/** Transitions voting → results, tallies votes, and emits round:results + game:over. */
export function advanceToResults(
  roomCode: string,
  io: SocketIOServer,
  broadcast: Broadcast,
): void {
  const room = getRoom(roomCode);
  if (!room || room.phase !== 'voting') return;

  clearPhaseTimer(roomCode);

  const results = finalizeRound(room, Math.random, Date.now());
  updateRoom(results);

  const result = results.lastResult!;
  io.to(roomCode).emit(EVENTS.ROUND_RESULTS, result);
  io.to(roomCode).emit(EVENTS.GAME_OVER, {
    winningSide: result.winningSide,
    roundNumber: results.roundNumber,
  });
  broadcast(results);
  logger.info(`Room ${roomCode}: game over — ${result.winningSide} win (accused: ${result.accusedPlayerId ?? 'none'})`);
}
