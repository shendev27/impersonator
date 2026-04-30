import { Server as SocketIOServer } from 'socket.io';
import type { Socket } from 'socket.io';
import type { Server as HttpServer } from 'http';
import { EVENTS } from '@imposter/shared';
import type { Player, Room } from '@imposter/shared';
import { getSession, type Session } from '../state/sessionStore';
import { getRoom, updateRoom, deleteRoom, MAX_PLAYERS } from '../state/roomStore';
import { projectRoom, toPublicPlayer } from '../state/projection';
import { scheduleReconnectExpiry, cancelReconnectTimer } from './reconnect';
import { registerLobbyHandlers } from './handlers/lobby';
import { registerGameHandlers } from './handlers/game';
import { registerVoteHandlers } from './handlers/vote';
import { registerChatHandlers } from './handlers/chat';
import { logger } from '../util/logger';

interface SocketData {
  session: Session;
  roomCode: string;
}

export function setupGateway(httpServer: HttpServer, corsOrigin: string): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: { origin: corsOrigin, methods: ['GET', 'POST'], credentials: true },
  });

  /** Sends each player their own projected room snapshot. */
  function broadcastRoomState(room: Room): void {
    for (const [pid, player] of Object.entries(room.players)) {
      if (player.isConnected && player.socketId) {
        io.to(player.socketId).emit(EVENTS.ROOM_STATE, { room: projectRoom(room, pid) });
      }
    }
  }

  io.use((socket, next) => {
    const { token, roomCode } = socket.handshake.query as { token?: string; roomCode?: string };
    if (!token || !roomCode) return next(new Error('MISSING_PARAMS'));
    if (!getSession(token)) return next(new Error('INVALID_TOKEN'));
    if (!getRoom(roomCode.toUpperCase())) return next(new Error('ROOM_NOT_FOUND'));
    socket.data.session = getSession(token);
    socket.data.roomCode = roomCode.toUpperCase();
    next();
  });

  io.on('connection', (socket: Socket) => {
    const { session, roomCode } = socket.data as SocketData;
    const { playerId, displayName } = session;

    let room = getRoom(roomCode)!;
    const existing = room.players[playerId];

    if (existing) {
      // Reconnecting (or host's first WS connect after POST /rooms)
      cancelReconnectTimer(playerId);
      room = {
        ...room,
        players: { ...room.players, [playerId]: { ...existing, isConnected: true, socketId: socket.id } },
      };
      updateRoom(room);
      socket.join(roomCode);
      socket.to(roomCode).emit(EVENTS.PLAYER_RECONNECTED, { playerId });
      logger.debug(`${displayName} reconnected to ${roomCode}`);
    } else {
      if (room.phase !== 'lobby') {
        socket.emit(EVENTS.ERROR, { code: 'GAME_IN_PROGRESS', message: 'Game already started' });
        socket.disconnect();
        return;
      }
      if (Object.keys(room.players).length >= MAX_PLAYERS) {
        socket.emit(EVENTS.ERROR, { code: 'ROOM_FULL', message: 'Room is full (max 10 players)' });
        socket.disconnect();
        return;
      }

      const newPlayer: Player = {
        id: playerId,
        displayName,
        isHost: playerId === room.hostId,
        isReady: false,
        isConnected: true,
        socketId: socket.id,
        role: null,
        word: null,
        hasVoted: false,
        voteTarget: null,
      };

      room = { ...room, players: { ...room.players, [playerId]: newPlayer } };
      updateRoom(room);
      socket.join(roomCode);
      socket.to(roomCode).emit(EVENTS.PLAYER_JOINED, { player: toPublicPlayer(newPlayer) });
      logger.debug(`${displayName} joined ${roomCode}`);
    }

    broadcastRoomState(room);
    registerLobbyHandlers(socket, broadcastRoomState);
    registerGameHandlers(io, socket, broadcastRoomState);
    registerVoteHandlers(io, socket, broadcastRoomState);
    registerChatHandlers(io, socket, broadcastRoomState);

    socket.on('disconnect', () => handleDisconnect(io, socket, broadcastRoomState));
  });

  return io;
}

function handleDisconnect(
  io: SocketIOServer,
  socket: Socket,
  broadcastRoomState: (room: Room) => void,
): void {
  const { session, roomCode } = socket.data as SocketData;
  const { playerId, displayName } = session;

  const room = getRoom(roomCode);
  if (!room) return;

  const player = room.players[playerId];
  if (!player?.isConnected) return;

  const updated: Room = {
    ...room,
    players: { ...room.players, [playerId]: { ...player, isConnected: false, socketId: null } },
  };
  updateRoom(updated);
  io.to(roomCode).emit(EVENTS.PLAYER_DISCONNECTED, { playerId });
  logger.debug(`${displayName} disconnected from ${roomCode}`);

  scheduleReconnectExpiry(playerId, () =>
    evictPlayer(io, roomCode, playerId, broadcastRoomState),
  );
}

function evictPlayer(
  io: SocketIOServer,
  roomCode: string,
  playerId: string,
  broadcastRoomState: (room: Room) => void,
): void {
  const room = getRoom(roomCode);
  if (!room) return;

  const { [playerId]: _evicted, ...remaining } = room.players;

  if (Object.keys(remaining).length === 0) {
    deleteRoom(roomCode);
    return;
  }

  // Promote a new host if the evicted player was host
  let newHostId = room.hostId;
  if (room.hostId === playerId) {
    newHostId = Object.keys(remaining)[0];
    remaining[newHostId] = { ...remaining[newHostId], isHost: true };
  }

  const evicted: Room = { ...room, hostId: newHostId, players: remaining };
  updateRoom(evicted);
  io.to(roomCode).emit(EVENTS.PLAYER_LEFT, { playerId });
  broadcastRoomState(evicted);
}
