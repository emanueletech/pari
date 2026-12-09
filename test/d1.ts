// A small in-memory stand-in for Cloudflare D1, backed by better-sqlite3, for tests.
import Database from "better-sqlite3";

class Stmt {
  constructor(
    private db: Database.Database,
    private sql: string,
    private params: unknown[] = [],
  ) {}
  bind(...params: unknown[]) {
    return new Stmt(this.db, this.sql, params);
  }
  private args() {
    // D1 accepts ?1 style and plain ? placeholders; better-sqlite3 handles both positionally.
    return this.params.map((p) => (typeof p === "boolean" ? (p ? 1 : 0) : p === undefined ? null : p));
  }
  private prepared() {
    return this.db.prepare(this.sql.replace(/\?\d+/g, "?"));
  }
  async first<T>(): Promise<T | null> {
    const s = this.prepared();
    if (!s.reader) {
      s.run(...this.args());
      return null;
    }
    return (s.get(...this.args()) as T) ?? null;
  }
  async all<T>(): Promise<{ results: T[] }> {
    const s = this.prepared();
    if (!s.reader) {
      s.run(...this.args());
      return { results: [] };
    }
    return { results: s.all(...this.args()) as T[] };
  }
  async run() {
    const s = this.prepared();
    if (s.reader) {
      s.all(...this.args());
      return { meta: { changes: 0 } };
    }
    const r = s.run(...this.args());
    return { meta: { changes: r.changes } };
  }
  runSync() {
    const s = this.prepared();
    if (s.reader) return s.all(...this.args());
    return s.run(...this.args());
  }
}

export function createD1(): D1Database {
  const db = new Database(":memory:");
  const api = {
    prepare: (sql: string) => new Stmt(db, sql),
    batch: async (stmts: Stmt[]) => {
      const tx = db.transaction(() => stmts.map((s) => s.runSync()));
      return tx();
    },
    exec: async (sql: string) => db.exec(sql),
  };
  return api as unknown as D1Database;
}
