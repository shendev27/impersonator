import { getDb } from './client';
import type { WordPair } from '@imposter/shared';

interface PairRow {
  id: string;
  pack_id: string;
  primary_word: string;
  alternate_word: string | null;
}

/** Returns a uniformly random word pair from the given pack, or null if the pack is empty. */
export function pickWordPair(packId: string): WordPair | null {
  const pairs = getDb()
    .prepare<[string], PairRow>('SELECT * FROM word_pairs WHERE pack_id = ?')
    .all(packId);

  if (pairs.length === 0) return null;
  const row = pairs[Math.floor(Math.random() * pairs.length)];
  return {
    id: row.id,
    packId: row.pack_id,
    primaryWord: row.primary_word,
    alternateWord: row.alternate_word,
  };
}
