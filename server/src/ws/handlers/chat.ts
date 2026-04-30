import { randomUUID } from 'crypto';
import type { Server as SocketIOServer, Socket } from 'socket.io';
import { EVENTS } from '@imposter/shared';
import type { ChatSendPayload, Room } from '@imposter/shared';
import { getRoom, updateRoom } from '../../state/roomStore';
import type { Session } from '../../state/sessionStore';

const MAX_CHAT_LOG = 100;
const MAX_TEXT_LEN = 200;
const FLOOD_WINDOW_MS = 500;

type Broadcast = (room: Room) => void;

export function registerChatHandlers(
  io: SocketIOServer,
  socket: Socket,
  broadcast: Broadcast,
): void {
  const { session, roomCode } = socket.data as { session: Session; roomCode: string };
  const { playerId } = session;

  let lastMessageAt = 0;

  socket.on(EVENTS.CHAT_SEND, (payload: ChatSendPayload) => {
    const room = getRoom(roomCode);
    if (!room || room.phase === 'lobby' || room.phase === 'results' || room.phase === 'ended') return;

    const now = Date.now();
    if (now - lastMessageAt < FLOOD_WINDOW_MS) return;
    lastMessageAt = now;

    const text = String((payload as { text?: unknown }).text ?? '')
      .trim()
      .slice(0, MAX_TEXT_LEN);
    if (!text) return;

    const msg = { id: randomUUID(), playerId, text, timestamp: now, phase: room.phase };
    const chatLog = [...room.chatLog, msg].slice(-MAX_CHAT_LOG);
    const updated: Room = { ...room, chatLog };
    updateRoom(updated);

    io.to(roomCode).emit(EVENTS.CHAT_MESSAGE, msg);
    broadcast(updated);
  });
}
