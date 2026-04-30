import type { ImposterMode, Player, WordPair } from '../types';

/**
 * Assigns exactly one imposter chosen uniformly at random.
 * All other players become crew. Roles are set; word assignment is separate.
 */
export function assignRoles(
  players: Record<string, Player>,
  rng: () => number,
): Record<string, Player> {
  const ids = Object.keys(players);
  const imposterIndex = Math.floor(rng() * ids.length);
  const imposterId = ids[imposterIndex];

  const updated: Record<string, Player> = {};
  for (const id of ids) {
    updated[id] = { ...players[id], role: id === imposterId ? 'imposter' : 'crew' };
  }
  return updated;
}

/**
 * Assigns words to all players based on their role.
 * Crew always receives the primary word.
 * Imposter receives: null ('no_word') or the alternate word ('alt_word').
 * Falls back to null if 'alt_word' mode is requested but alternateWord is absent.
 */
export function assignWords(
  players: Record<string, Player>,
  wordPair: WordPair,
  imposterMode: ImposterMode,
): Record<string, Player> {
  const updated: Record<string, Player> = {};
  for (const [id, player] of Object.entries(players)) {
    let word: string | null;
    if (player.role === 'imposter') {
      word = imposterMode === 'alt_word' ? (wordPair.alternateWord ?? null) : null;
    } else {
      word = wordPair.primaryWord;
    }
    updated[id] = { ...player, word };
  }
  return updated;
}
