import type { Server as SocketIOServer, Socket } from 'socket.io';
import { EVENTS, startGame, beginDiscussion, resetToLobby, MIN_PLAYERS } from '@imposter/shared';
import type { HostStartGamePayload, Room } from '@imposter/shared';
import { getRoom, updateRoom } from '../../state/roomStore';
import { pickWordPair } from '../../db/wordPairs';
import { schedulePhaseTimer } from '../timers';
import { advanceToVoting } from '../phases';
import type { Session } from '../../state/sessionStore';
import { logger } from '../../util/logger';

type Broadcast = (room: Room) => void;

export function registerGameHandlers(
  io: SocketIOServer,
  socket: Socket,
  broadcast: Broadcast,
): void {
  const { session, roomCode } = socket.data as { session: Session; roomCode: string };
  const { playerId } = session;

  socket.on(EVENTS.HOST_START_GAME, (payload: HostStartGamePayload) => {
    const room = getRoom(roomCode);
    if (!room || room.phase !== 'lobby') return;
    if (room.hostId !== playerId) {
      socket.emit(EVENTS.ERROR, { code: 'NOT_HOST', message: 'Only the host can start the game' });
      return;
    }
    const playerCount = Object.keys(room.players).length;
    if (playerCount < MIN_PLAYERS) {
      socket.emit(EVENTS.ERROR, { code: 'NOT_ENOUGH_PLAYERS', message: `Need at least ${MIN_PLAYERS} players` });
      return;
    }

    const packId = payload.packId ?? room.settings.packId;
    const wordPair = pickWordPair(packId);
    if (!wordPair) {
      socket.emit(EVENTS.ERROR, { code: 'INVALID_PACK', message: 'Pack not found or has no word pairs' });
      return;
    }

    const settings = { ...room.settings, packId, ...(payload.settings ?? {}) };

    // lobby → assigning: roles and words assigned
    const assigned = startGame({ ...room, settings }, wordPair, Math.random, Date.now());
    updateRoom(assigned);
    io.to(roomCode).emit(EVENTS.GAME_STARTED, { phase: assigned.phase, roundNumber: assigned.roundNumber });

    // Send each player their word privately
    for (const [pid, player] of Object.entries(assigned.players)) {
      if (player.isConnected && player.socketId) {
        io.to(player.socketId).emit(EVENTS.WORD_ASSIGNED, {
          word: player.word,
          isImposter: player.role === 'imposter',
        });
      }
    }

    // assigning → discussion: start the clock
    const discussing = beginDiscussion(assigned, Date.now());
    updateRoom(discussing);
    io.to(roomCode).emit(EVENTS.PHASE_CHANGED, { phase: discussing.phase, endsAt: discussing.phaseEndsAt });
    broadcast(discussing);

    const discussionMs = (discussing.phaseEndsAt ?? Date.now()) - Date.now();
    schedulePhaseTimer(roomCode, discussionMs, () => advanceToVoting(roomCode, io, broadcast));
    logger.info(`Room ${roomCode}: game started (${playerCount} players, pack: ${packId})`);
  });

  socket.on(EVENTS.HOST_NEXT_ROUND, () => {
    const room = getRoom(roomCode);
    if (!room || room.phase !== 'results' || room.hostId !== playerId) return;

    const lobby = resetToLobby(room, Date.now());
    updateRoom(lobby);
    io.to(roomCode).emit(EVENTS.PHASE_CHANGED, { phase: 'lobby', endsAt: null });
    broadcast(lobby);
    logger.info(`Room ${roomCode}: reset to lobby`);
  });
}
