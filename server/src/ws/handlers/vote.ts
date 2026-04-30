import type { Server as SocketIOServer, Socket } from 'socket.io';
import { EVENTS, submitVote, allPlayersVoted } from '@imposter/shared';
import type { VoteCastPayload, Room } from '@imposter/shared';
import { getRoom, updateRoom } from '../../state/roomStore';
import { clearPhaseTimer } from '../timers';
import { advanceToResults } from '../phases';
import type { Session } from '../../state/sessionStore';

type Broadcast = (room: Room) => void;

export function registerVoteHandlers(
  io: SocketIOServer,
  socket: Socket,
  broadcast: Broadcast,
): void {
  const { session, roomCode } = socket.data as { session: Session; roomCode: string };
  const { playerId } = session;

  socket.on(EVENTS.VOTE_CAST, (payload: VoteCastPayload) => {
    const room = getRoom(roomCode);
    if (!room || room.phase !== 'voting') return;

    try {
      const updated = submitVote(room, playerId, payload.targetPlayerId);
      updateRoom(updated);

      const votedCount = Object.values(updated.players).filter((p) => p.hasVoted).length;
      const totalNeeded = Object.values(updated.players).filter((p) => p.isConnected).length;
      io.to(roomCode).emit(EVENTS.VOTE_UPDATE, { votedCount, totalNeeded });

      if (allPlayersVoted(updated)) {
        clearPhaseTimer(roomCode);
        advanceToResults(roomCode, io, broadcast);
      } else {
        broadcast(updated);
      }
    } catch (err) {
      socket.emit(EVENTS.ERROR, { code: 'VOTE_ERROR', message: (err as Error).message });
    }
  });
}
