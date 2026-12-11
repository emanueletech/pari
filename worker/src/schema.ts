// D1 schema. Migrations run automatically (and idempotently) on the first request
// of each Worker instance, so deploying needs no manual database step.

export const MIGRATIONS: string[][] = [
  [
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      first_name TEXT NOT NULL,
      last_name TEXT,
      username TEXT,
      photo_url TEXT,
      lang TEXT NOT NULL DEFAULT 'en',
      lang_set INTEGER NOT NULL DEFAULT 0,
      can_dm INTEGER NOT NULL DEFAULT 0,
      paypal TEXT,
      revolut TEXT,
      iban TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      seen_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'EUR',
      chat_instance TEXT UNIQUE,
      invite TEXT NOT NULL UNIQUE,
      created_by INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL REFERENCES groups(id),
      user_id INTEGER REFERENCES users(id),
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (group_id, user_id)
    )`,
    `CREATE INDEX IF NOT EXISTS members_user ON members(user_id)`,
    `CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL REFERENCES groups(id),
      title TEXT NOT NULL,
      amount INTEGER NOT NULL,
      payer TEXT NOT NULL REFERENCES members(id),
      mode TEXT NOT NULL,
      date TEXT NOT NULL,
      recurring_id TEXT,
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    )`,
    `CREATE INDEX IF NOT EXISTS expenses_group ON expenses(group_id, date)`,
    `CREATE TABLE IF NOT EXISTS shares (
      expense_id TEXT NOT NULL REFERENCES expenses(id),
      member_id TEXT NOT NULL REFERENCES members(id),
      amount INTEGER NOT NULL,
      value REAL NOT NULL,
      PRIMARY KEY (expense_id, member_id)
    )`,
    `CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL REFERENCES groups(id),
      from_member TEXT NOT NULL REFERENCES members(id),
      to_member TEXT NOT NULL REFERENCES members(id),
      amount INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      confirmed_at TEXT
    )`,
    `CREATE INDEX IF NOT EXISTS payments_group ON payments(group_id)`,
    `CREATE TABLE IF NOT EXISTS recurring (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL REFERENCES groups(id),
      title TEXT NOT NULL,
      amount INTEGER NOT NULL,
      payer TEXT NOT NULL,
      mode TEXT NOT NULL,
      parts TEXT NOT NULL,
      day INTEGER NOT NULL,
      next_date TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
    `CREATE INDEX IF NOT EXISTS recurring_due ON recurring(active, next_date)`,
    `CREATE TABLE IF NOT EXISTS activity (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL,
      user_id INTEGER,
      kind TEXT NOT NULL,
      data TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
    `CREATE INDEX IF NOT EXISTS activity_group ON activity(group_id, created_at)`,
  ],
  [
    // The Telegram group a kitty posts its news to (the bot must be a member of it).
    `ALTER TABLE groups ADD COLUMN tg_chat_id INTEGER`,
    `ALTER TABLE groups ADD COLUMN tg_chat_title TEXT`,
    `ALTER TABLE groups ADD COLUMN tg_lang TEXT`,
    `ALTER TABLE groups ADD COLUMN notify INTEGER NOT NULL DEFAULT 1`,
    `CREATE INDEX IF NOT EXISTS groups_tg_chat ON groups(tg_chat_id)`,
    // Group chats the bot is in. The token goes in the "Apri Pari" button the bot posts there,
    // so the Mini App knows which chat it was opened from.
    `CREATE TABLE IF NOT EXISTS chats (
      chat_id INTEGER PRIMARY KEY,
      token TEXT NOT NULL UNIQUE,
      title TEXT,
      lang TEXT NOT NULL DEFAULT 'en',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
  ],
  [
    // People the bot has seen in a group chat (admins, people who used it there).
    // Telegram gives bots no member list, so this is what new kitties can offer to add.
    `CREATE TABLE IF NOT EXISTS chat_users (
      chat_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      first_name TEXT NOT NULL,
      seen_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (chat_id, user_id)
    )`,
  ],
  [
    // Emoji label of an expense (see shared/categories.ts); null when none was picked.
    `ALTER TABLE expenses ADD COLUMN category TEXT`,
    `ALTER TABLE recurring ADD COLUMN category TEXT`,
  ],
  [
    // Pari Plus (per kitty, paid in Telegram Stars) and its features.
    `ALTER TABLE groups ADD COLUMN plus_until TEXT`,
    `ALTER TABLE groups ADD COLUMN plus_by INTEGER`,
    `ALTER TABLE users ADD COLUMN supporter INTEGER NOT NULL DEFAULT 0`,
    `CREATE TABLE IF NOT EXISTS star_payments (
      charge_id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      group_id TEXT,
      kind TEXT NOT NULL,
      amount INTEGER NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS group_labels (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL,
      emoji TEXT NOT NULL,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
    `CREATE INDEX IF NOT EXISTS group_labels_group ON group_labels(group_id)`,
    // Expenses paid in another currency keep what was really paid; amount is converted.
    `ALTER TABLE expenses ADD COLUMN orig_amount INTEGER`,
    `ALTER TABLE expenses ADD COLUMN orig_currency TEXT`,
    `ALTER TABLE expenses ADD COLUMN fx_rate REAL`,
    `CREATE TABLE IF NOT EXISTS fx_rates (
      day TEXT NOT NULL,
      base TEXT NOT NULL,
      quote TEXT NOT NULL,
      rate REAL NOT NULL,
      PRIMARY KEY (day, base, quote)
    )`,
    `CREATE TABLE IF NOT EXISTS usage (
      group_id TEXT NOT NULL,
      day TEXT NOT NULL,
      kind TEXT NOT NULL,
      n INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (group_id, day, kind)
    )`,
  ],
  [
    // Group chats where the bot already asked to be made admin (it asks once).
    `CREATE TABLE IF NOT EXISTS chat_hints (
      chat_id INTEGER PRIMARY KEY,
      admin_hint_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
  ],
  [
    // Public supporters list: null = not asked yet, 'username' | 'name' = listed that way, 'no' = hidden.
    `ALTER TABLE users ADD COLUMN listing TEXT`,
  ],
  [
    // When the bot last greeted a group, and private chats that already saw the tutorial.
    `CREATE TABLE IF NOT EXISTS chat_greeted (chat_id INTEGER PRIMARY KEY, at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS tutorial_seen (chat_id INTEGER PRIMARY KEY, at TEXT NOT NULL DEFAULT (datetime('now')))`,
  ],
  [
    // Pari from a plain browser (e.g. a link shared on WhatsApp): people get a negative user id and a
    // secret kept on their phone. Only its SHA-256 is stored.
    `CREATE TABLE IF NOT EXISTS web_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      seen_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
    `CREATE INDEX IF NOT EXISTS web_sessions_user ON web_sessions(user_id)`,
  ],
];

let migrated = false;

export async function migrate(db: D1Database): Promise<void> {
  if (migrated) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`).run();
  const row = await db.prepare(`SELECT value FROM meta WHERE key = 'schema'`).first<{ value: string }>();
  let version = row ? Number(row.value) : 0;
  while (version < MIGRATIONS.length) {
    const stmts = MIGRATIONS[version].map((sql) => db.prepare(sql));
    version += 1;
    stmts.push(
      db.prepare(`INSERT INTO meta (key, value) VALUES ('schema', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(String(version)),
    );
    await db.batch(stmts);
  }
  migrated = true;
}

/** Test helper: forget that migrations ran (new in-memory database). */
export function resetMigrationFlag(): void {
  migrated = false;
}
