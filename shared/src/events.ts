import type {
  Phase,
  WinningSide,
  GameSettings,
  RoundResult,
  ProjectedRoom,
  PublicPlayer,
} from './types';

/** All WebSocket event name constants. Import these on both sides — never use raw strings. */
export const EVENTS = {
  // S→C: full room snapshot, sent on connect and after every state change
  ROOM_STATE: 'room:state',
  // S→C: validation or auth failure
  ERROR: 'error',

  // C→S
  PLAYER_READY: 'player:ready',
  // S→C broadcast
  PLAYER_JOINED: 'player:joined',
  PLAYER_LEFT: 'player:left',
  // C→S (host only)
  HOST_START_GAME: 'host:start_game',

  // S→C broadcast
  GAME_STARTED: 'game:started',
  // S→C private (per-player)
  WORD_ASSIGNED: 'word:assigned',
  // S→C broadcast
  PHASE_CHANGED: 'phase:changed',
  // C→S
  VOTE_CAST: 'vote:cast',
  // S→C broadcast (counts only — targets hidden until results)
  VOTE_UPDATE: 'vote:update',
  // S→C broadcast
  ROUND_RESULTS: 'round:results',
  GAME_OVER: 'game:over',
  // C→S (host only): go back to lobby after results
  HOST_NEXT_ROUND: 'host:next_round',


  // C→S
  CHAT_SEND: 'chat:send',
  // S→C broadcast
  CHAT_MESSAGE: 'chat:message',

  // S→C broadcast
  PLAYER_DISCONNECTED: 'player:disconnected',
  PLAYER_RECONNECTED: 'player:reconnected',
} as const;

export type EventName = (typeof EVENTS)[keyof typeof EVENTS];

// ── C→S payloads (client intent) ────────────────────────────────────────────

export interface PlayerReadyPayload {
  ready: boolean;
}

export interface HostStartGamePayload {
  packId: string;
  settings?: Partial<Pick<GameSettings, 'imposterMode' | 'discussionSeconds' | 'votingSeconds'>>;
}

export interface VoteCastPayload {
  targetPlayerId: string;
}

export interface ChatSendPayload {
  text: string;
}

// ── S→C payloads (server facts) ─────────────────────────────────────────────

export interface RoomStatePayload {
  room: ProjectedRoom;
}

export interface ErrorPayload {
  code: string;
  message: string;
}

export interface PlayerJoinedPayload {
  player: PublicPlayer;
}

export interface PlayerLeftPayload {
  playerId: string;
}

export interface GameStartedPayload {
  phase: Phase;
  roundNumber: number;
}

export interface WordAssignedPayload {
  word: string | null;
  isImposter: boolean;
}

export interface PhaseChangedPayload {
  phase: Phase;
  endsAt: number | null;
}

export interface VoteUpdatePayload {
  votedCount: number;
  totalNeeded: number;
}

export type RoundResultsPayload = RoundResult;

export interface GameOverPayload {
  winningSide: WinningSide;
  roundNumber: number;
}

export interface ChatMessagePayload {
  playerId: string;
  text: string;
  timestamp: number;
}

export interface PlayerDisconnectedPayload {
  playerId: string;
}

export interface PlayerReconnectedPayload {
  playerId: string;
}

/** Generic WS envelope used on both sides. */
export interface WsMessage<T = unknown> {
  type: EventName | string;
  payload: T;
}
