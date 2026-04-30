import { describe, it, expect } from 'vitest';
import { assignRoles, assignWords } from './assignment';
import type { Player, WordPair } from '../types';

function makePlayer(id: string, overrides?: Partial<Player>): Player {
  return {
    id,
    displayName: `Player ${id}`,
    isHost: false,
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

function makePlayers(ids: string[]): Record<string, Player> {
  return Object.fromEntries(ids.map((id) => [id, makePlayer(id)]));
}

const wordPair: WordPair = {
  id: 'wp1',
  packId: 'pack1',
  primaryWord: 'Apple',
  alternateWord: 'Pear',
};

const seededRng = (value: number) => () => value;

describe('assignRoles', () => {
  it('assigns exactly one imposter among 5 players', () => {
    const players = makePlayers(['a', 'b', 'c', 'd', 'e']);
    const result = assignRoles(players, seededRng(0));
    const imposters = Object.values(result).filter((p) => p.role === 'imposter');
    const crew = Object.values(result).filter((p) => p.role === 'crew');
    expect(imposters).toHaveLength(1);
    expect(crew).toHaveLength(4);
  });

  it('assigns exactly one imposter among 3 players', () => {
    const players = makePlayers(['a', 'b', 'c']);
    const result = assignRoles(players, seededRng(0));
    const imposters = Object.values(result).filter((p) => p.role === 'imposter');
    expect(imposters).toHaveLength(1);
  });

  it('every player receives a role (none remain null)', () => {
    const players = makePlayers(['a', 'b', 'c', 'd']);
    const result = assignRoles(players, seededRng(0.5));
    for (const p of Object.values(result)) {
      expect(p.role).not.toBeNull();
    }
  });

  it('rng=0 selects the first player as imposter', () => {
    const players = makePlayers(['a', 'b', 'c']);
    const result = assignRoles(players, seededRng(0));
    expect(result['a'].role).toBe('imposter');
    expect(result['b'].role).toBe('crew');
    expect(result['c'].role).toBe('crew');
  });

  it('rng close to 1 selects the last player as imposter', () => {
    const players = makePlayers(['a', 'b', 'c']);
    const result = assignRoles(players, seededRng(0.99));
    expect(result['c'].role).toBe('imposter');
  });

  it('different rng values produce different assignments across multiple calls', () => {
    const players = makePlayers(['a', 'b', 'c', 'd', 'e']);
    const assignments = new Set<string>();
    for (let i = 0; i < 5; i++) {
      const result = assignRoles(players, seededRng(i / 5));
      const imposter = Object.values(result).find((p) => p.role === 'imposter')!;
      assignments.add(imposter.id);
    }
    expect(assignments.size).toBeGreaterThan(1);
  });

  it('does not mutate the input players', () => {
    const players = makePlayers(['a', 'b', 'c']);
    const before = JSON.stringify(players);
    assignRoles(players, seededRng(0));
    expect(JSON.stringify(players)).toBe(before);
  });
});

describe('assignWords', () => {
  it('crew players receive the primary word', () => {
    const players = makePlayers(['a', 'b', 'c']);
    const withRoles = assignRoles(players, seededRng(0)); // 'a' is imposter
    const result = assignWords(withRoles, wordPair, 'no_word');
    expect(result['b'].word).toBe('Apple');
    expect(result['c'].word).toBe('Apple');
  });

  it('imposter receives null in no_word mode', () => {
    const players = makePlayers(['a', 'b', 'c']);
    const withRoles = assignRoles(players, seededRng(0)); // 'a' is imposter
    const result = assignWords(withRoles, wordPair, 'no_word');
    expect(result['a'].word).toBeNull();
  });

  it('imposter receives alternateWord in alt_word mode', () => {
    const players = makePlayers(['a', 'b', 'c']);
    const withRoles = assignRoles(players, seededRng(0)); // 'a' is imposter
    const result = assignWords(withRoles, wordPair, 'alt_word');
    expect(result['a'].word).toBe('Pear');
  });

  it('falls back to null in alt_word mode when alternateWord is absent', () => {
    const pairNoAlt: WordPair = { ...wordPair, alternateWord: null };
    const players = makePlayers(['a', 'b', 'c']);
    const withRoles = assignRoles(players, seededRng(0)); // 'a' is imposter
    const result = assignWords(withRoles, pairNoAlt, 'alt_word');
    expect(result['a'].word).toBeNull();
  });

  it('does not mutate input players', () => {
    const players = makePlayers(['a', 'b', 'c']);
    const withRoles = assignRoles(players, seededRng(0));
    const before = JSON.stringify(withRoles);
    assignWords(withRoles, wordPair, 'no_word');
    expect(JSON.stringify(withRoles)).toBe(before);
  });
});
