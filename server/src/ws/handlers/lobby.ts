import type { Socket } from 'socket.io';
import { EVENTS } from '@imposter/shared';
import type { PlayerReadyPayload, Room } from '@imposter/shared';
import { getRoom, updateRoom } from '../../state/roomStore';
import type { Session } from '../../state/sessionStore';

type Broadcast = (room: Room) => void;

export function registerLobbyHandlers(socket: Socket, broadcast: Broadcast): void {
  const { session, roomCode } = socket.data as { session: Session; roomCode: string };
  const { playerId } = session;

  socket.on(EVENTS.PLAYER_READY, (payload: PlayerReadyPayload) => {
    const room = getRoom(roomCode);
    if (!room || room.phase !== 'lobby') return;
    const player = room.players[playerId];
    if (!player) return;

    const updated: Room = {
      ...room,
      players: { ...room.players, [playerId]: { ...player, isReady: payload.ready } },
    };
    updateRoom(updated);
    broadcast(updated);
  });

}
