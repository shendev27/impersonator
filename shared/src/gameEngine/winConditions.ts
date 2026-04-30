import type { Player, WinningSide } from '../types';

/**
 * Determines which side wins based on who was accused.
 * Crew wins only if the accused player is the imposter.
 * A null accusation (no votes cast) is a win for the imposters.
 */
export function determineWinner(
  accusedPlayerId: string | null,
  players: Record<string, Player>,
): WinningSide {
  if (accusedPlayerId === null) return 'imposters';
  const accused = players[accusedPlayerId];
  if (!accused) return 'imposters';
  return accused.role === 'imposter' ? 'crew' : 'imposters';
}
