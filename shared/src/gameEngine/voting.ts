import type { Room } from '../types';

/**
 * Records a player's vote. Throws if the phase is wrong, the voter has
 * already voted, or either ID is not in the room.
 */
export function submitVote(room: Room, voterId: string, targetId: string): Room {
  if (room.phase !== 'voting') {
    throw new Error(`Cannot vote in phase: ${room.phase}`);
  }
  const voter = room.players[voterId];
  if (!voter) throw new Error(`Unknown voter: ${voterId}`);
  if (room.players[targetId] === undefined) throw new Error(`Unknown target: ${targetId}`);
  if (voter.hasVoted) throw new Error(`Player ${voterId} has already voted`);

  return {
    ...room,
    players: {
      ...room.players,
      [voterId]: { ...voter, hasVoted: true, voteTarget: targetId },
    },
  };
}

/**
 * Tallies votes from voteRecord and returns the accused player's ID.
 * Ties are broken by uniform random selection using the injected rng.
 * Returns null if no votes were cast.
 */
export function tallyVotes(
  voteRecord: Record<string, string>,
  rng: () => number,
): string | null {
  const counts: Record<string, number> = {};
  for (const targetId of Object.values(voteRecord)) {
    counts[targetId] = (counts[targetId] ?? 0) + 1;
  }

  const entries = Object.entries(counts);
  if (entries.length === 0) return null;

  const maxVotes = Math.max(...entries.map(([, c]) => c));
  const tied = entries.filter(([, c]) => c === maxVotes).map(([id]) => id);

  if (tied.length === 1) return tied[0];
  return tied[Math.floor(rng() * tied.length)];
}

/** True when every connected player has submitted a vote. */
export function allPlayersVoted(room: Room): boolean {
  return Object.values(room.players).every((p) => !p.isConnected || p.hasVoted);
}

/** Extracts the vote record from the current room state. */
export function buildVoteRecord(room: Room): Record<string, string> {
  const record: Record<string, string> = {};
  for (const [id, player] of Object.entries(room.players)) {
    if (player.hasVoted && player.voteTarget !== null) {
      record[id] = player.voteTarget;
    }
  }
  return record;
}
