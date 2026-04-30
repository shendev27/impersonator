import type { WordPair } from '@imposter/shared';

export const FALLBACK_PAIRS: WordPair[] = [
  { id: 'f1', packId: 'local', primaryWord: 'Dog', alternateWord: 'Cat' },
  { id: 'f2', packId: 'local', primaryWord: 'Coffee', alternateWord: 'Tea' },
  { id: 'f3', packId: 'local', primaryWord: 'Pizza', alternateWord: 'Pasta' },
  { id: 'f4', packId: 'local', primaryWord: 'Beach', alternateWord: 'Pool' },
  { id: 'f5', packId: 'local', primaryWord: 'Guitar', alternateWord: 'Violin' },
  { id: 'f6', packId: 'local', primaryWord: 'Apple', alternateWord: 'Pear' },
  { id: 'f7', packId: 'local', primaryWord: 'Soccer', alternateWord: 'Basketball' },
  { id: 'f8', packId: 'local', primaryWord: 'Castle', alternateWord: 'Fort' },
  { id: 'f9', packId: 'local', primaryWord: 'Train', alternateWord: 'Bus' },
  { id: 'f10', packId: 'local', primaryWord: 'Doctor', alternateWord: 'Nurse' },
];

export function randomFallbackPair(rng: () => number): WordPair {
  return FALLBACK_PAIRS[Math.floor(rng() * FALLBACK_PAIRS.length)];
}
