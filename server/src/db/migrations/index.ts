import type Database from 'better-sqlite3';
import { logger } from '../../util/logger';

interface Migration {
  name: string;
  up: (db: Database.Database) => void;
}

const migrations: Migration[] = [
  {
    name: '001_create_word_tables',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS word_packs (
          id          TEXT    PRIMARY KEY,
          name        TEXT    NOT NULL,
          category    TEXT    NOT NULL,
          is_default  INTEGER NOT NULL DEFAULT 0,
          created_by  TEXT    NULL,
          created_at  INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS word_pairs (
          id             TEXT PRIMARY KEY,
          pack_id        TEXT NOT NULL REFERENCES word_packs(id) ON DELETE CASCADE,
          primary_word   TEXT NOT NULL,
          alternate_word TEXT NULL
        );
      `);
    },
  },
];

export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT    NOT NULL UNIQUE,
      applied_at INTEGER NOT NULL
    )
  `);

  const applied = new Set(
    db.prepare<[], { name: string }>('SELECT name FROM _migrations').all().map((r) => r.name),
  );

  for (const migration of migrations) {
    if (applied.has(migration.name)) continue;
    db.transaction(() => {
      migration.up(db);
      db.prepare('INSERT INTO _migrations (name, applied_at) VALUES (?, ?)').run(
        migration.name,
        Date.now(),
      );
    })();
    logger.info(`Migration applied: ${migration.name}`);
  }
}
