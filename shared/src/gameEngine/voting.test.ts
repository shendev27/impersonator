import { describe, it, expect } from 'vitest';
import { submitVote, tallyVotes, allPlayersVoted, buildVoteRecord } from './voting';
import type { Player, Room } from '../types';

function makePlayer(id: string, overrides?: Partial<Player>): Player {
  return {
    id,
    displayName: `Player ${id}`,
    isHost: false,
    isReady: true,
    isConnected: true,
    socketId: null,
    role: 'crew',
    word: 'Apple',
    hasVoted: false,
    voteTarget: null,
    ...overrides,
  };
}

function makeVotingRoom(playerIds: string[]): Room {
  const players: Record<string, Player> = Object.fromEntries(
    playerIds.map((id) => [id, makePlayer(id)]),
  );
  return {
    code: 'TEST',
    hostId: playerIds[0],
    players,
    phase: 'voting',
    roundNumber: 1,
    settings: {
      packId: 'default',
      imposterMode: 'no_word',
      discussionSeconds: 120,
      votingSeconds: 60,
    },
    currentWordPair: { id: 'wp1', packId: 'p1', primaryWord: 'Apple', alternateWord: 'Pear' },
    phaseEndsAt: null,
    chatLog: [],
    lastResult: null,
    createdAt: 1000,
    lastActivityAt: 1000,
  };
}

const seededRng = (v: number) => () => v;

describe('submitVote', () => {
  it('records the vote and marks voter as hasVoted', () => {
    const room = makeVotingRoom(['a', 'b', 'c']);
    const updated = submitVote(room, 'a', 'b');
    expect(updated.players['a'].hasVoted).toBe(true);
    expect(updated.players['a'].voteTarget).toBe('b');
  });

  it('throws if not in voting phase', () => {
    const room = { ...makeVotingRoom(['a', 'b', 'c']), phase: 'discussion' as const };
    expect(() => submitVote(room, 'a', 'b')).toThrow(/phase/i);
  });

  it('throws if voter has already voted', () => {
    const room = makeVotingRoom(['a', 'b', 'c']);
    const after = submitVote(room, 'a', 'b');
    expect(() => submitVote(after, 'a', 'c')).toThrow(/already voted/i);
  });

  it('throws if voter ID is unknown', () => {
    const room = makeVotingRoom(['a', 'b', 'c']);
    expect(() => submitVote(room, 'z', 'b')).toThrow(/unknown voter/i);
  });

  it('throws if target ID is unknown', () => {
    const room = makeVotingRoom(['a', 'b', 'c']);
    expect(() => submitVote(room, 'a', 'z')).toThrow(/unknown target/i);
  });

  it('does not mutate the input room', () => {
    const room = makeVotingRoom(['a', 'b', 'c']);
    const before = JSON.stringify(room);
    submitVote(room, 'a', 'b');
    expect(JSON.stringify(room)).toBe(before);
  });
});

describe('tallyVotes', () => {
  it('returns the player with the most votes', () => {
    const votes = { a: 'b', c: 'b', d: 'c' }; // b=2, c=1
    expect(tallyVotes(votes, seededRng(0))).toBe('b');
  });

  it('returns null when no votes were cast', () => {
    expect(tallyVotes({}, seededRng(0))).toBeNull();
  });

  it('returns the sole player when all votes converge', () => {
    const votes = { a: 'c', b: 'c', d: 'c' };
    expect(tallyVotes(votes, seededRng(0))).toBe('c');
  });

  it('breaks a 2-way tie by selecting the first candidate when rng=0', () => {
    const votes = { a: 'b', c: 'b', d: 'c', e: 'c' }; // b=2, c=2
    const result = tallyVotes(votes, seededRng(0));
    expect(['b', 'c']).toContain(result);
  });

  it('produces different tie-break outcomes for different rng values', () => {
    const votes = { a: 'b', c: 'b', d: 'c', e: 'c' };
    const r1 = tallyVotes(votes, seededRng(0));
    const r2 = tallyVotes(votes, seededRng(0.99));
    // One of the two tied players should win each time
    expect(['b', 'c']).toContain(r1);
    expect(['b', 'c']).toContain(r2);
    // Both candidates should be reachable (seeded rng 0 vs 0.99)
    expect(r1).not.toBe(r2);
  });

  it('handles a 3-way tie', () => {
    const votes = { p1: 'a', p2: 'b', p3: 'c' }; // a=b=c=1
    const result = tallyVotes(votes, seededRng(0));
    expect(['a', 'b', 'c']).toContain(result);
  });
});

describe('allPlayersVoted', () => {
  it('returns true when all connected players have voted', () => {
    const room = makeVotingRoom(['a', 'b', 'c']);
    const r1 = submitVote(room, 'a', 'b');
    const r2 = submitVote(r1, 'b', 'a');
    const r3 = submitVote(r2, 'c', 'a');
    expect(allPlayersVoted(r3)).toBe(true);
  });

  it('returns false when some players have not voted', () => {
    const room = makeVotingRoom(['a', 'b', 'c']);
    const r1 = submitVote(room, 'a', 'b');
    expect(allPlayersVoted(r1)).toBe(false);
  });

  it('ignores disconnected players', () => {
    const room = makeVotingRoom(['a', 'b', 'c']);
    // disconnect 'c'
    const roomWithDisconnect: Room = {
      ...room,
      players: { ...room.players, c: { ...room.players['c'], isConnected: false } },
    };
    const r1 = submitVote(roomWithDisconnect, 'a', 'b');
    const r2 = submitVote(r1, 'b', 'a');
    expect(allPlayersVoted(r2)).toBe(true);
  });
});

describe('buildVoteRecord', () => {
  it('extracts votes from a room where some players have voted', () => {
    const room = makeVotingRoom(['a', 'b', 'c']);
    const r1 = submitVote(room, 'a', 'b');
    const r2 = submitVote(r1, 'c', 'b');
    const record = buildVoteRecord(r2);
    expect(record).toEqual({ a: 'b', c: 'b' });
  });

  it('returns empty record when no one has voted', () => {
    const room = makeVotingRoom(['a', 'b', 'c']);
    expect(buildVoteRecord(room)).toEqual({});
  });
});
