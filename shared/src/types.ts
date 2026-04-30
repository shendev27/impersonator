export type Phase = 'lobby' | 'assigning' | 'discussion' | 'voting' | 'results' | 'ended';
export type Role = 'crew' | 'imposter';
export type ImposterMode = 'no_word' | 'alt_word';
export type WinningSide = 'crew' | 'imposters';

export interface Player {
  id: string;
  displayName: string;
  isHost: boolean;
  isReady: boolean;
  isConnected: boolean;
  socketId: string | null;
  // game-scoped: null until game starts
  role: Role | null;
  word: string | null;
  hasVoted: boolean;
  voteTarget: string | null;
}

/** Client-visible player — no private role/word/socketId. */
export type PublicPlayer = Pick<
  Player,
  'id' | 'displayName' | 'isHost' | 'isReady' | 'isConnected' | 'hasVoted'
>;

export interface ChatMessage {
  id: string;
  playerId: string;
  text: string;
  timestamp: number;
  phase: Phase;
}

export interface WordPair {
  id: string;
  packId: string;
  primaryWord: string;
  alternateWord: string | null;
}

export interface WordPack {
  id: string;
  name: string;
  category: string;
  isDefault: boolean;
  createdBy: string | null;
  createdAt: number;
}

export interface GameSettings {
  packId: string;
  imposterMode: ImposterMode;
  discussionSeconds: number;
  votingSeconds: number;
}

export interface RoundResult {
  accusedPlayerId: string | null;
  wasImposter: boolean;
  word: string;
  alternateWord: string | null;
  /** voterId → targetId */
  votes: Record<string, string>;
  winningSide: WinningSide;
}

export interface Room {
  code: string;
  hostId: string;
  /** Keyed by player ID. Plain object for JSON serializability. */
  players: Record<string, Player>;
  phase: Phase;
  roundNumber: number;
  settings: GameSettings;
  currentWordPair: WordPair | null;
  phaseEndsAt: number | null;
  /** Capped at MAX_CHAT_LOG server-side. */
  chatLog: ChatMessage[];
  lastResult: RoundResult | null;
  createdAt: number;
  lastActivityAt: number;
}

/**
 * What the server sends each individual client — private fields filtered per player.
 * Produced by server/src/state/projection.ts.
 */
export interface ProjectedRoom {
  code: string;
  hostId: string;
  players: Record<string, PublicPlayer>;
  phase: Phase;
  roundNumber: number;
  settings: GameSettings;
  phaseEndsAt: number | null;
  chatLog: ChatMessage[];
  lastResult: RoundResult | null;
  /** The requesting player's assigned word (null if not yet assigned or no_word imposter). */
  myWord: string | null;
  /** Whether the requesting player is the imposter this round. */
  isImposter: boolean;
}
