import type { Room, WordPair } from '../types';
import { assignRoles, assignWords } from './assignment';
import { tallyVotes, buildVoteRecord } from './voting';
import { determineWinner } from './winConditions';

export const MIN_PLAYERS = 3;

/**
 * Transitions lobby → assigning.
 * Assigns roles and words to all players.
 * Throws if the room is not in the lobby phase or has too few players.
 */
export function startGame(
  room: Room,
  wordPair: WordPair,
  rng: () => number,
  now: number,
): Room {
  if (room.phase !== 'lobby') {
    throw new Error(`startGame requires phase 'lobby', got '${room.phase}'`);
  }
  const playerCount = Object.keys(room.players).length;
  if (playerCount < MIN_PLAYERS) {
    throw new Error(`Need at least ${MIN_PLAYERS} players, have ${playerCount}`);
  }

  const withRoles = assignRoles(room.players, rng);
  const withWords = assignWords(withRoles, wordPair, room.settings.imposterMode);

  return {
    ...room,
    phase: 'assigning',
    currentWordPair: wordPair,
    players: withWords,
    phaseEndsAt: null,
    lastActivityAt: now,
  };
}

/**
 * Transitions assigning → discussion.
 * Sets the discussion phase timer.
 */
export function beginDiscussion(room: Room, now: number): Room {
  if (room.phase !== 'assigning') {
    throw new Error(`beginDiscussion requires phase 'assigning', got '${room.phase}'`);
  }
  return {
    ...room,
    phase: 'discussion',
    phaseEndsAt: now + room.settings.discussionSeconds * 1000,
    lastActivityAt: now,
  };
}

/**
 * Transitions discussion → voting.
 * Resets all vote state and sets the voting phase timer.
 */
export function beginVoting(room: Room, now: number): Room {
  if (room.phase !== 'discussion') {
    throw new Error(`beginVoting requires phase 'discussion', got '${room.phase}'`);
  }

  const players = Object.fromEntries(
    Object.entries(room.players).map(([id, p]) => [
      id,
      { ...p, hasVoted: false, voteTarget: null },
    ]),
  );

  return {
    ...room,
    phase: 'voting',
    players,
    phaseEndsAt: now + room.settings.votingSeconds * 1000,
    lastActivityAt: now,
  };
}

/**
 * Transitions voting → results.
 * Tallies votes, determines the accused player and winning side,
 * and stores the result in lastResult.
 */
export function finalizeRound(room: Room, rng: () => number, now: number): Room {
  if (room.phase !== 'voting') {
    throw new Error(`finalizeRound requires phase 'voting', got '${room.phase}'`);
  }

  const voteRecord = buildVoteRecord(room);
  const accusedPlayerId = tallyVotes(voteRecord, rng);
  const winningSide = determineWinner(accusedPlayerId, room.players);

  const accused = accusedPlayerId !== null ? room.players[accusedPlayerId] : null;

  return {
    ...room,
    phase: 'results',
    phaseEndsAt: null,
    lastActivityAt: now,
    lastResult: {
      accusedPlayerId,
      wasImposter: accused?.role === 'imposter',
      word: room.currentWordPair?.primaryWord ?? '',
      alternateWord: room.currentWordPair?.alternateWord ?? null,
      votes: voteRecord,
      winningSide,
    },
  };
}

/**
 * Transitions results → lobby for a new game.
 * Clears all per-round player state and increments the round counter.
 */
export function resetToLobby(room: Room, now: number): Room {
  if (room.phase !== 'results') {
    throw new Error(`resetToLobby requires phase 'results', got '${room.phase}'`);
  }

  const players = Object.fromEntries(
    Object.entries(room.players).map(([id, p]) => [
      id,
      { ...p, role: null, word: null, hasVoted: false, voteTarget: null, isReady: false },
    ]),
  );

  return {
    ...room,
    phase: 'lobby',
    players,
    currentWordPair: null,
    phaseEndsAt: null,
    lastResult: null,
    roundNumber: room.roundNumber + 1,
    lastActivityAt: now,
  };
}
