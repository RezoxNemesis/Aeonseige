-- Aeon Siege online: Cloudflare D1 schema
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY, token_hash TEXT NOT NULL, name TEXT NOT NULL,
  trophies INTEGER NOT NULL DEFAULT 0, core INTEGER NOT NULL DEFAULT 1, clan TEXT,
  base TEXT, garrison TEXT, keep_lvl INTEGER DEFAULT 0, loot_sun INTEGER DEFAULT 0, loot_ae INTEGER DEFAULT 0,
  caps TEXT, save TEXT, shield_until INTEGER DEFAULT 0, locked_until INTEGER DEFAULT 0,
  last_chat INTEGER DEFAULT 0, last_req INTEGER DEFAULT 0, created INTEGER, updated INTEGER
);
CREATE INDEX IF NOT EXISTS players_trophies ON players (trophies);
CREATE INDEX IF NOT EXISTS players_clan ON players (clan);
CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY, attacker TEXT, defender TEXT, base TEXT, seed INTEGER, created INTEGER, war TEXT, done INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS raids (
  id INTEGER PRIMARY KEY AUTOINCREMENT, defender TEXT, attacker TEXT, attacker_name TEXT, attacker_clan TEXT,
  stars INTEGER, pct INTEGER, sun INTEGER, ae INTEGER, tro INTEGER, base TEXT, army TEXT, seed INTEGER, inputs TEXT,
  created INTEGER, seen INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS raids_def ON raids (defender, seen);
CREATE TABLE IF NOT EXISTS clans (
  id TEXT PRIMARY KEY, name TEXT UNIQUE, emblem INTEGER, color INTEGER, leader TEXT, created INTEGER, war TEXT
);
CREATE TABLE IF NOT EXISTS chat (
  id INTEGER PRIMARY KEY AUTOINCREMENT, clan TEXT, player TEXT, name TEXT, text TEXT, created INTEGER
);
CREATE INDEX IF NOT EXISTS chat_clan ON chat (clan, id);
CREATE TABLE IF NOT EXISTS requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT, clan TEXT, player TEXT, name TEXT, want INTEGER, got TEXT, created INTEGER, claimed INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS requests_clan ON requests (clan, claimed);
CREATE TABLE IF NOT EXISTS wars (
  id TEXT PRIMARY KEY, clan_a TEXT, clan_b TEXT, starts INTEGER, ends INTEGER, done INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS war_attacks (
  war TEXT, attacker TEXT, target TEXT, clan TEXT, stars INTEGER, pct INTEGER, created INTEGER,
  PRIMARY KEY (war, attacker, target)
);
CREATE TABLE IF NOT EXISTS war_queue (clan TEXT PRIMARY KEY, created INTEGER);
