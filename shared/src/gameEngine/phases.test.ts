import { describe, it, expect } from 'vitest';
import { startGame, beginDiscussion, beginVoting, finalizeRound, resetToLobby, MIN_PLAYERS } from './phases';
import { submitVote } from './voting';
import type { Player, Room, WordPair } from '../types';

const NOW = 10_000;

const wordPair: WordPair = {
  id: 'wp1',
  packId: 'pack1',
  primaryWord: 'Apple',
  alternateWord: 'Pear',
};

function makePlayer(id: string, overrides?: Partial<Player>): Player {
  return {
    id,
    displayName: `Player ${id}`,
    isHost: id === 'host',
    isReady: true,
    isConnected: true,
    socketId: null,
    role: null,
    word: null,
    hasVoted: false,
    voteTarget: null,
    ...overrides,
  };
}

function makeLobbyRoom(playerIds: string[]): Room {
  return {
    code: 'TEST',
    hostId: playerIds[0],
    players: Object.fromEntries(playerIds.map((id) => [id, makePlayer(id)])),
    phase: 'lobby',
    roundNumber: 1,
    settings: {
      packId: 'pack1',
      imposterMode: 'no_word',
      discussionSeconds: 120,
      votingSeconds: 60,
    },
    currentWordPair: null,
    phaseEndsAt: null,
    chatLog: [],
    lastResult: null,
    createdAt: NOW,
    lastActivityAt: NOW,
  };
}

const seededRng = (v: number) => () => v;

// Advance a lobby room all the way through voting → results
function playRound(room: Room, rng: () => number = seededRng(0)): Room {
  let r = startGame(room, wordPair, rng, NOW);
  r = beginDiscussion(r, NOW);
  r = beginVoting(r, NOW);
  // have all players vote for the first player
  const firstId = Object.keys(r.players)[0];
  for (const id of Object.keys(r.players)) {
    r = submitVote(r, id, firstId);
  }
  return finalizeRound(r, rng, NOW);
}

describe('startGame', () => {
  it('transitions lobby → assigning', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    const result = startGame(room, wordPair, seededRng(0), NOW);
    expect(result.phase).toBe('assigning');
  });

  it('assigns roles to all players', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    const result = startGame(room, wordPair, seededRng(0), NOW);
    for (const p of Object.values(result.players)) {
      expect(p.role).not.toBeNull();
    }
  });

  it('stores the word pair on the room', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    const result = startGame(room, wordPair, seededRng(0), NOW);
    expect(result.currentWordPair).toEqual(wordPair);
  });

  it(`throws when there are fewer than ${MIN_PLAYERS} players`, () => {
    const room = makeLobbyRoom(['a', 'b']); // only 2
    expect(() => startGame(room, wordPair, seededRng(0), NOW)).toThrow(/players/i);
  });

  it('throws when called outside lobby phase', () => {
    const room = { ...makeLobbyRoom(['a', 'b', 'c']), phase: 'discussion' as const };
    expect(() => startGame(room, wordPair, seededRng(0), NOW)).toThrow(/phase/i);
  });

  it('does not mutate the input room', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    const before = JSON.stringify(room);
    startGame(room, wordPair, seededRng(0), NOW);
    expect(JSON.stringify(room)).toBe(before);
  });
});

describe('beginDiscussion', () => {
  it('transitions assigning → discussion', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    const assigned = startGame(room, wordPair, seededRng(0), NOW);
    const result = beginDiscussion(assigned, NOW);
    expect(result.phase).toBe('discussion');
  });

  it('sets phaseEndsAt based on discussionSeconds', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    const assigned = startGame(room, wordPair, seededRng(0), NOW);
    const result = beginDiscussion(assigned, NOW);
    expect(result.phaseEndsAt).toBe(NOW + 120 * 1000);
  });

  it('throws when called outside assigning phase', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    expect(() => beginDiscussion(room, NOW)).toThrow(/phase/i);
  });
});

describe('beginVoting', () => {
  it('transitions discussion → voting', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    const r = beginDiscussion(startGame(room, wordPair, seededRng(0), NOW), NOW);
    const result = beginVoting(r, NOW);
    expect(result.phase).toBe('voting');
  });

  it('sets phaseEndsAt based on votingSeconds', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    const r = beginDiscussion(startGame(room, wordPair, seededRng(0), NOW), NOW);
    const result = beginVoting(r, NOW);
    expect(result.phaseEndsAt).toBe(NOW + 60 * 1000);
  });

  it('resets any previously recorded votes', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    const r = beginDiscussion(startGame(room, wordPair, seededRng(0), NOW), NOW);
    const voting = beginVoting(r, NOW);
    for (const p of Object.values(voting.players)) {
      expect(p.hasVoted).toBe(false);
      expect(p.voteTarget).toBeNull();
    }
  });

  it('throws when called outside discussion phase', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    expect(() => beginVoting(room, NOW)).toThrow(/phase/i);
  });
});

describe('finalizeRound', () => {
  it('transitions voting → results', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    const result = playRound(room);
    expect(result.phase).toBe('results');
  });

  it('populates lastResult', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    const result = playRound(room);
    expect(result.lastResult).not.toBeNull();
    expect(result.lastResult?.word).toBe('Apple');
  });

  it('identifies the correct accused player (player with most votes)', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    let r = startGame(room, wordPair, seededRng(0), NOW);
    r = beginDiscussion(r, NOW);
    r = beginVoting(r, NOW);
    // a and b vote for c; c votes for a → c is accused
    r = submitVote(r, 'a', 'c');
    r = submitVote(r, 'b', 'c');
    r = submitVote(r, 'c', 'a');
    r = finalizeRound(r, seededRng(0), NOW);
    expect(r.lastResult?.accusedPlayerId).toBe('c');
  });

  it('winningSide is crew when the imposter is accused', () => {
    // rng=0 → 'a' is imposter; everyone votes for 'a'
    const room = makeLobbyRoom(['a', 'b', 'c']);
    let r = startGame(room, wordPair, seededRng(0), NOW);
    r = beginDiscussion(r, NOW);
    r = beginVoting(r, NOW);
    r = submitVote(r, 'a', 'a');
    r = submitVote(r, 'b', 'a');
    r = submitVote(r, 'c', 'a');
    r = finalizeRound(r, seededRng(0), NOW);
    expect(r.lastResult?.winningSide).toBe('crew');
    expect(r.lastResult?.wasImposter).toBe(true);
  });

  it('winningSide is imposters when a crew member is accused', () => {
    // rng=0 → 'a' is imposter; everyone votes for 'b' (crew)
    const room = makeLobbyRoom(['a', 'b', 'c']);
    let r = startGame(room, wordPair, seededRng(0), NOW);
    r = beginDiscussion(r, NOW);
    r = beginVoting(r, NOW);
    r = submitVote(r, 'a', 'b');
    r = submitVote(r, 'b', 'b');
    r = submitVote(r, 'c', 'b');
    r = finalizeRound(r, seededRng(0), NOW);
    expect(r.lastResult?.winningSide).toBe('imposters');
    expect(r.lastResult?.wasImposter).toBe(false);
  });

  it('winningSide is imposters when no votes were cast', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    let r = startGame(room, wordPair, seededRng(0), NOW);
    r = beginDiscussion(r, NOW);
    r = beginVoting(r, NOW);
    r = finalizeRound(r, seededRng(0), NOW); // no votes
    expect(r.lastResult?.winningSide).toBe('imposters');
    expect(r.lastResult?.accusedPlayerId).toBeNull();
  });

  it('throws when called outside voting phase', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    expect(() => finalizeRound(room, seededRng(0), NOW)).toThrow(/phase/i);
  });
});

describe('resetToLobby', () => {
  it('transitions results → lobby', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    const results = playRound(room);
    const lobby = resetToLobby(results, NOW);
    expect(lobby.phase).toBe('lobby');
  });

  it('increments roundNumber', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    const results = playRound(room);
    const lobby = resetToLobby(results, NOW);
    expect(lobby.roundNumber).toBe(2);
  });

  it('clears per-round player state', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    const results = playRound(room);
    const lobby = resetToLobby(results, NOW);
    for (const p of Object.values(lobby.players)) {
      expect(p.role).toBeNull();
      expect(p.word).toBeNull();
      expect(p.hasVoted).toBe(false);
      expect(p.voteTarget).toBeNull();
      expect(p.isReady).toBe(false);
    }
  });

  it('clears currentWordPair and lastResult', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    const results = playRound(room);
    const lobby = resetToLobby(results, NOW);
    expect(lobby.currentWordPair).toBeNull();
    expect(lobby.lastResult).toBeNull();
  });

  it('throws when called outside results phase', () => {
    const room = makeLobbyRoom(['a', 'b', 'c']);
    expect(() => resetToLobby(room, NOW)).toThrow(/phase/i);
  });
});
