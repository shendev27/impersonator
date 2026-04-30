import { io, type Socket } from 'socket.io-client';
import { EVENTS } from '@imposter/shared';
import type {
  RoomStatePayload,
  VoteUpdatePayload,
  ErrorPayload,
} from '@imposter/shared';
import { useRoomStore } from './store';

let socket: Socket | null = null;

export function connectSocket(token: string, roomCode: string): void {
  disconnectSocket();

  socket = io({
    query: { token, roomCode },
    transports: ['websocket'],
  });

  socket.on(EVENTS.ROOM_STATE, (payload: RoomStatePayload) => {
    useRoomStore.getState().setRoom(payload.room);
  });

  socket.on(EVENTS.VOTE_UPDATE, (payload: VoteUpdatePayload) => {
    useRoomStore.getState().setVoteUpdate(payload);
  });

  socket.on(EVENTS.ERROR, (payload: ErrorPayload) => {
    useRoomStore.getState().setError(payload.message);
  });

  socket.on('connect_error', (err: Error) => {
    useRoomStore.getState().setError(err.message);
  });
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function getSocket(): Socket | null {
  return socket;
}

export function socketEmit(event: string, payload?: object): void {
  socket?.emit(event, payload);
}
