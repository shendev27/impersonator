import type Database from 'better-sqlite3';
import { logger } from '../util/logger';

interface PairDef {
  id: string;
  primary: string;
  alternate: string | null;
}

interface PackDef {
  id: string;
  name: string;
  category: string;
  pairs: PairDef[];
}

const DEFAULT_PACKS: PackDef[] = [
  {
    id: 'pack-everyday',
    name: 'Everyday Objects',
    category: 'General',
    pairs: [
      { id: 'pair-ev-01', primary: 'Apple',  alternate: 'Pear' },
      { id: 'pair-ev-02', primary: 'Guitar', alternate: 'Violin' },
      { id: 'pair-ev-03', primary: 'Chair',  alternate: 'Stool' },
      { id: 'pair-ev-04', primary: 'Coffee', alternate: 'Tea' },
      { id: 'pair-ev-05', primary: 'Dog',    alternate: 'Cat' },
      { id: 'pair-ev-06', primary: 'Book',   alternate: 'Magazine' },
      { id: 'pair-ev-07', primary: 'Car',    alternate: 'Bus' },
      { id: 'pair-ev-08', primary: 'Phone',  alternate: 'Tablet' },
    ],
  },
  {
    id: 'pack-locations',
    name: 'Locations',
    category: 'Places',
    pairs: [
      { id: 'pair-loc-01', primary: 'Beach',     alternate: 'Lake' },
      { id: 'pair-loc-02', primary: 'Hospital',  alternate: 'Clinic' },
      { id: 'pair-loc-03', primary: 'Restaurant',alternate: 'Cafe' },
      { id: 'pair-loc-04', primary: 'Airport',   alternate: 'Train Station' },
      { id: 'pair-loc-05', primary: 'Library',   alternate: 'Bookstore' },
      { id: 'pair-loc-06', primary: 'Park',      alternate: 'Garden' },
      { id: 'pair-loc-07', primary: 'School',    alternate: 'University' },
      { id: 'pair-loc-08', primary: 'Gym',       alternate: 'Pool' },
    ],
  },
  {
    id: 'pack-animals',
    name: 'Animals',
    category: 'Nature',
    pairs: [
      { id: 'pair-anim-01', primary: 'Lion',      alternate: 'Tiger' },
      { id: 'pair-anim-02', primary: 'Eagle',     alternate: 'Hawk' },
      { id: 'pair-anim-03', primary: 'Shark',     alternate: 'Dolphin' },
      { id: 'pair-anim-04', primary: 'Elephant',  alternate: 'Rhino' },
      { id: 'pair-anim-05', primary: 'Snake',     alternate: 'Lizard' },
      { id: 'pair-anim-06', primary: 'Butterfly', alternate: 'Moth' },
      { id: 'pair-anim-07', primary: 'Horse',     alternate: 'Donkey' },
      { id: 'pair-anim-08', primary: 'Frog',      alternate: 'Toad' },
    ],
  },
  {
    id: 'pack-sports',
    name: 'Sports',
    category: 'Sports',
    pairs: [
      { id: 'pair-sp-01', primary: 'Soccer',     alternate: 'Rugby' },
      { id: 'pair-sp-02', primary: 'Basketball', alternate: 'Volleyball' },
      { id: 'pair-sp-03', primary: 'Tennis',     alternate: 'Badminton' },
      { id: 'pair-sp-04', primary: 'Swimming',   alternate: 'Diving' },
      { id: 'pair-sp-05', primary: 'Boxing',     alternate: 'Wrestling' },
      { id: 'pair-sp-06', primary: 'Baseball',   alternate: 'Softball' },
      { id: 'pair-sp-07', primary: 'Cycling',    alternate: 'Running' },
      { id: 'pair-sp-08', primary: 'Skiing',     alternate: 'Snowboarding' },
    ],
  },
];

export function seedDefaultPacks(db: Database.Database): void {
  const insertPack = db.prepare(`
    INSERT OR IGNORE INTO word_packs (id, name, category, is_default, created_by, created_at)
    VALUES (?, ?, ?, 1, NULL, ?)
  `);
  const insertPair = db.prepare(`
    INSERT OR IGNORE INTO word_pairs (id, pack_id, primary_word, alternate_word)
    VALUES (?, ?, ?, ?)
  `);

  db.transaction(() => {
    for (const pack of DEFAULT_PACKS) {
      insertPack.run(pack.id, pack.name, pack.category, Date.now());
      for (const pair of pack.pairs) {
        insertPair.run(pair.id, pack.id, pair.primary, pair.alternate);
      }
    }
  })();

  logger.info('Default word packs seeded');
}
