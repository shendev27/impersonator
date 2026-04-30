import { describe, it, expect } from 'vitest';
import { determineWinner } from './winConditions';
import type { Player } from '../types';

function makePlayer(id: string, role: 'crew' | 'imposter'): Player {
  return {
    id,
    displayName: id,
    isHost: false,
    isReady: true,
    isConnected: true,
    socketId: null,
    role,
    word: null,
    hasVoted: false,
    voteTarget: null,
  };
}

describe('determineWinner', () => {
  const players: Record<string, Player> = {
    a: makePlayer('a', 'imposter'),
    b: makePlayer('b', 'crew'),
    c: makePlayer('c', 'crew'),
  };

  it('crew wins when the imposter is accused', () => {
    expect(determineWinner('a', players)).toBe('crew');
  });

  it('imposters win when a crew member is accused', () => {
    expect(determineWinner('b', players)).toBe('imposters');
    expect(determineWinner('c', players)).toBe('imposters');
  });

  it('imposters win when accusedPlayerId is null (no votes)', () => {
    expect(determineWinner(null, players)).toBe('imposters');
  });

  it('imposters win when accusedPlayerId is not in the room', () => {
    expect(determineWinner('unknown', players)).toBe('imposters');
  });
});
