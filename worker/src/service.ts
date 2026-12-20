// Data access and business rules.
import { computeBalances, naiveTransferCount, settle, splitAmount, type Share, type SplitMode } from "../../shared/money";
import type {
  Activity,
  Bootstrap,
  Stats,
  Expense,
  ExpenseInput,
  GroupState,
  GroupSummary,
  Lang,
  Me,
  Member,
  Payment,
  Recurring,
  WebInvite,
} from "../../shared/types";
import { pickLang } from "../../shared/types";
import { isCategory } from "../../shared/categories";
import { FX_CURRENCIES, MAX_LABELS, PLUS_FOREVER, PLUS_PRICES, RECEIPTS_PER_DAY, TIP_AMOUNTS, type PlusPlan } from "../../shared/plus";
import { randomId, sha256, type InitData, type TgUser } from "./auth";

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

const GROUP_CHATS = new Set(["group", "supergroup"]);

export interface ChatRef {
  chatId: number;
  title: string | null;
  lang: Lang;
}
const MAX_TITLE = 80;
const MAX_NAME = 40;
const WEB_STARTS_PER_DAY = 30;
const MAX_AMOUNT = 10_000_000_00;

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Same day next month, clamped to the month's length (31 Jan -> 28/29 Feb). */
export function nextMonthDate(date: string, day: number): string {
  const [y, m] = date.split("-").map(Number);
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  const d = Math.min(day, last);
  return `${ny}-${String(nm).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function cleanText(s: unknown, max: number): string {
  if (typeof s !== "string") throw new HttpError(400, "text");
  const t = s.replace(/\s+/g, " ").trim();
  if (!t || t.length > max) throw new HttpError(400, "text");
  return t;
}

function isDate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
}

export class Service {
  constructor(
    private db: D1Database,
    /** Network access for exchange rates (tests pass a fake). */
    private fetcher: (url: string) => Promise<Response> = (url) => fetch(url),
  ) {}

  // ---------- users ----------

  async upsertUser(u: TgUser): Promise<void> {
    const lang = pickLang(u.language_code);
    await this.db
      .prepare(
        `INSERT INTO users (id, first_name, last_name, username, photo_url, lang, can_dm)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
         ON CONFLICT(id) DO UPDATE SET
           first_name = excluded.first_name,
           last_name = excluded.last_name,
           username = excluded.username,
           photo_url = excluded.photo_url,
           lang = CASE WHEN users.lang_set = 1 THEN users.lang ELSE excluded.lang END,
           can_dm = MAX(users.can_dm, excluded.can_dm),
           seen_at = datetime('now')`,
      )
      .bind(u.id, u.first_name.slice(0, 64), u.last_name ?? null, u.username ?? null, u.photo_url ?? null, lang, u.allows_write_to_pm ? 1 : 0)
      .run();
  }

  async getMe(userId: number): Promise<Me> {
    const r = await this.db.prepare(`SELECT * FROM users WHERE id = ?`).bind(userId).first<Record<string, unknown>>();
    if (!r) throw new HttpError(401, "user");
    return {
      id: r.id as number,
      firstName: r.first_name as string,
      lang: pickLang(r.lang as string),
      paypal: (r.paypal as string) ?? null,
      revolut: (r.revolut as string) ?? null,
      iban: (r.iban as string) ?? null,
      canDm: r.can_dm === 1,
      supporter: r.supporter === 1,
      username: (r.username as string) ?? null,
      listing: (r.listing as Me["listing"]) ?? null,
      starsGiven: ((await this.db.prepare(`SELECT COALESCE(SUM(amount), 0) AS n FROM star_payments WHERE user_id = ?`).bind(userId).first<{ n: number }>())?.n ?? 0) as number,
    };
  }

  async updateMe(userId: number, body: Record<string, unknown>): Promise<Me> {
    const norm = (v: unknown, re: RegExp, transform = (s: string) => s): string | null | undefined => {
      if (v === undefined) return undefined;
      if (v === null || v === "") return null;
      if (typeof v !== "string") throw new HttpError(400, "payment");
      const s = transform(v.trim());
      if (!re.test(s)) throw new HttpError(400, "payment");
      return s;
    };
    const paypal = norm(body.paypal, /^[A-Za-z0-9]{1,40}$/, (s) => s.replace(/^(https?:\/\/)?(www\.)?paypal\.me\//i, "").replace(/\/.*$/, ""));
    const revolut = norm(body.revolut, /^[A-Za-z0-9._-]{1,40}$/, (s) => s.replace(/^(https?:\/\/)?revolut\.me\//i, "").replace(/^@/, "").replace(/\/.*$/, ""));
    const iban = norm(body.iban, /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/, (s) => s.replace(/\s+/g, "").toUpperCase());
    const lang = body.lang === undefined ? undefined : pickLang(String(body.lang));
    const sets: string[] = [];
    const vals: unknown[] = [];
    if (paypal !== undefined) (sets.push("paypal = ?"), vals.push(paypal));
    if (revolut !== undefined) (sets.push("revolut = ?"), vals.push(revolut));
    if (iban !== undefined) (sets.push("iban = ?"), vals.push(iban));
    if (lang !== undefined) (sets.push("lang = ?", "lang_set = 1"), vals.push(lang));
    if (body.listing !== undefined) {
      if (body.listing !== "username" && body.listing !== "name" && body.listing !== "no") throw new HttpError(400, "listing");
      sets.push("listing = ?");
      vals.push(body.listing);
    }
    if (sets.length) await this.db.prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`).bind(...vals, userId).run();
    return this.getMe(userId);
  }

  async setCanDm(userId: number, allowed: boolean): Promise<void> {
    await this.db.prepare(`UPDATE users SET can_dm = ? WHERE id = ?`).bind(allowed ? 1 : 0, userId).run();
  }

  // ---------- web (no Telegram) ----------

  /** New person using Pari from a plain browser. Returns the secret that signs them in. */
  async createWebUser(name: string, lang: Lang): Promise<{ userId: number; token: string }> {
    let userId = 0;
    for (let i = 0; i < 5 && !userId; i++) {
      const n = crypto.getRandomValues(new Uint32Array(2));
      const id = -((n[0] % 2097152) * 4294967296 + n[1] + 1); // up to 2^53, never 0
      const taken = await this.db.prepare(`SELECT 1 FROM users WHERE id = ?`).bind(id).first();
      if (!taken) userId = id;
    }
    if (!userId) throw new HttpError(500, "server");
    const token = randomId(24);
    await this.db.batch([
      this.db.prepare(`INSERT INTO users (id, first_name, lang, lang_set, can_dm) VALUES (?, ?, ?, 1, 0)`).bind(userId, name, lang),
      this.db.prepare(`INSERT INTO web_sessions (token_hash, user_id) VALUES (?, ?)`).bind(await sha256(token), userId),
    ]);
    return { userId, token };
  }

  /** A browser session for an existing person (e.g. someone who signed in with Telegram on the website). */
  async createWebSession(userId: number): Promise<string> {
    const token = randomId(24);
    await this.db.prepare(`INSERT INTO web_sessions (token_hash, user_id) VALUES (?, ?)`).bind(await sha256(token), userId).run();
    return token;
  }

  /**
   * A browser-only person signs in with Telegram: their kitties, history and devices move to the Telegram account.
   * Kitties where both already have a seat keep both seats (nothing is merged inside a kitty).
   */
  async mergeWebUser(webId: number, tgId: number): Promise<void> {
    if (webId >= 0 || tgId <= 0) return;
    const db = this.db;
    await db.batch([
      db.prepare(`UPDATE members SET user_id = ? WHERE user_id = ? AND group_id NOT IN (SELECT group_id FROM members WHERE user_id = ?)`).bind(tgId, webId, tgId),
      db.prepare(`UPDATE groups SET created_by = ? WHERE created_by = ?`).bind(tgId, webId),
      db.prepare(`UPDATE expenses SET created_by = ? WHERE created_by = ?`).bind(tgId, webId),
      db.prepare(`UPDATE payments SET created_by = ? WHERE created_by = ?`).bind(tgId, webId),
      db.prepare(`UPDATE recurring SET created_by = ? WHERE created_by = ?`).bind(tgId, webId),
      db.prepare(`UPDATE activity SET user_id = ? WHERE user_id = ?`).bind(tgId, webId),
      db.prepare(`UPDATE web_sessions SET user_id = ? WHERE user_id = ?`).bind(tgId, webId),
    ]);
  }

  /** The person behind a web secret, shaped like Telegram's user so the rest of the code is shared. */
  async webUser(token: string): Promise<TgUser | null> {
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
    const hash = await sha256(token);
    const r = await this.db
      .prepare(`SELECT u.id, u.first_name, u.last_name, u.username, u.photo_url, u.can_dm, u.lang, s.seen_at FROM web_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`)
      .bind(hash)
      .first<{ id: number; first_name: string; last_name: string | null; username: string | null; photo_url: string | null; can_dm: number; lang: string; seen_at: string }>();
    if (!r) return null;
    if (r.seen_at.slice(0, 10) !== today()) await this.db.prepare(`UPDATE web_sessions SET seen_at = datetime('now') WHERE token_hash = ?`).bind(hash).run();
    // Everything already stored, so signing in from a browser never wipes what Telegram told us.
    return { id: r.id, first_name: r.first_name, last_name: r.last_name ?? undefined, username: r.username ?? undefined, photo_url: r.photo_url ?? undefined, allows_write_to_pm: r.can_dm === 1, language_code: r.lang };
  }

  /** What the "Who are you?" page shows before the visitor has an identity. Needs the secret invite code. */
  async inviteInfo(invite: string): Promise<WebInvite | null> {
    if (!/^[A-Za-z0-9_-]{6,32}$/.test(invite)) return null;
    const g = await this.db
      .prepare(`SELECT g.id, g.name, u.first_name AS creator FROM groups g LEFT JOIN users u ON u.id = g.created_by WHERE g.invite = ?`)
      .bind(invite)
      .first<{ id: string; name: string; creator: string | null }>();
    if (!g) return null;
    const rows = await this.db
      .prepare(`SELECT id, name, user_id FROM members WHERE group_id = ? ORDER BY created_at, rowid`)
      .bind(g.id)
      .all<{ id: string; name: string; user_id: number | null }>();
    return { group: g.id, name: g.name, creator: g.creator, members: rows.results.map((m) => ({ id: m.id, name: m.name, claimed: m.user_id !== null })) };
  }

  /** Counts sign-ups per network address and day, so nobody can mint identities in bulk. */
  async takeWebStart(ip: string): Promise<boolean> {
    const key = `ip:${(await sha256(`pari-web:${ip}`)).slice(0, 24)}`;
    const row = await this.db
      .prepare(`INSERT INTO usage (group_id, day, kind, n) VALUES (?, ?, 'web_start', 1) ON CONFLICT(group_id, day, kind) DO UPDATE SET n = n + 1 RETURNING n`)
      .bind(key, today())
      .first<{ n: number }>();
    return (row?.n ?? 1) <= WEB_STARTS_PER_DAY;
  }

  // ---------- groups ----------

  private async groupRow(id: string) {
    const g = await this.db.prepare(`SELECT * FROM groups WHERE id = ?`).bind(id).first<Record<string, unknown>>();
    if (!g) throw new HttpError(404, "group");
    return g;
  }

  async myMemberId(groupId: string, userId: number): Promise<string | null> {
    const r = await this.db.prepare(`SELECT id FROM members WHERE group_id = ? AND user_id = ?`).bind(groupId, userId).first<{ id: string }>();
    return r?.id ?? null;
  }

  async requireMember(groupId: string, userId: number): Promise<string> {
    await this.groupRow(groupId);
    const id = await this.myMemberId(groupId, userId);
    if (!id) throw new HttpError(403, "not_member");
    return id;
  }

  private async log(groupId: string, userId: number | null, kind: string, data: Record<string, unknown>) {
    await this.db
      .prepare(`INSERT INTO activity (id, group_id, user_id, kind, data) VALUES (?, ?, ?, ?, ?)`)
      .bind(randomId(), groupId, userId, kind, JSON.stringify(data))
      .run();
  }

  /** Works out which group to open from where the Mini App was launched. */
  async stats(): Promise<Stats> {
    const n = async (sql: string) => ((await this.db.prepare(sql).first<{ n: number }>())?.n ?? 0) as number;
    const ago = (days: number) => `datetime('now', '-${days} days')`;
    return {
      users: await n(`SELECT COUNT(*) AS n FROM users WHERE id > 0`),
      webUsers: await n(`SELECT COUNT(*) AS n FROM users WHERE id < 0`),
      newUsers7: await n(`SELECT COUNT(*) AS n FROM users WHERE created_at >= ${ago(7)}`),
      active1: await n(`SELECT COUNT(*) AS n FROM users WHERE seen_at >= ${ago(1)}`),
      active7: await n(`SELECT COUNT(*) AS n FROM users WHERE seen_at >= ${ago(7)}`),
      active30: await n(`SELECT COUNT(*) AS n FROM users WHERE seen_at >= ${ago(30)}`),
      kitties: await n(`SELECT COUNT(*) AS n FROM groups`),
      kittiesActive30: await n(`SELECT COUNT(DISTINCT group_id) AS n FROM expenses WHERE created_at >= ${ago(30)}`),
      expenses: await n(`SELECT COUNT(*) AS n FROM expenses WHERE deleted_at IS NULL`),
      tips: await n(`SELECT COUNT(*) AS n FROM star_payments WHERE kind = 'tip'`),
      tipStars: await n(`SELECT COALESCE(SUM(amount), 0) AS n FROM star_payments WHERE kind = 'tip'`),
      plus: await n(`SELECT COUNT(*) AS n FROM star_payments WHERE kind LIKE 'plus%'`),
      plusStars: await n(`SELECT COALESCE(SUM(amount), 0) AS n FROM star_payments WHERE kind LIKE 'plus%'`),
    };
  }

  async bootstrap(init: InitData): Promise<Bootstrap> {
    await this.upsertUser(init.user);
    const me = await this.getMe(init.user.id);
    let openGroup: string | null = null;
    let needsJoin = false;
    let chatWithoutGroup = false;
    const inGroupChat = !!init.chatInstance && GROUP_CHATS.has(init.chatType ?? "");

    const invite = init.startParam?.startsWith("g_") ? init.startParam.slice(2) : null;
    if (invite) {
      const g = await this.db.prepare(`SELECT id, chat_instance FROM groups WHERE invite = ?`).bind(invite).first<{ id: string; chat_instance: string | null }>();
      if (g) {
        openGroup = g.id;
        if (inGroupChat && !g.chat_instance) await this.tryBindChat(g.id, init.chatInstance!);
      }
    }
    if (!openGroup && inGroupChat) {
      const g = await this.db.prepare(`SELECT id FROM groups WHERE chat_instance = ?`).bind(init.chatInstance).first<{ id: string }>();
      if (g) {
        openGroup = g.id;
        // Opened from the button the bot posted in this chat: the kitty now posts its news here.
        const chat = await this.chatFromStart(init);
        if (chat) await this.linkChat(g.id, init.user.id, chat);
      } else chatWithoutGroup = true;
    }
    if (openGroup) needsJoin = !(await this.myMemberId(openGroup, init.user.id));
    const startChat = await this.chatFromStart(init);
    if (startChat) await this.rememberChatUser(startChat.chatId, init.user.id, init.user.first_name);

    return { me, groups: await this.myGroups(init.user.id), openGroup, chatWithoutGroup, needsJoin };
  }

  private async tryBindChat(groupId: string, chatInstance: string) {
    const taken = await this.db.prepare(`SELECT id FROM groups WHERE chat_instance = ?`).bind(chatInstance).first();
    if (!taken) await this.db.prepare(`UPDATE groups SET chat_instance = ? WHERE id = ? AND chat_instance IS NULL`).bind(chatInstance, groupId).run();
  }

  async myGroups(userId: number): Promise<GroupSummary[]> {
    const rows = await this.db
      .prepare(
        `SELECT g.id, g.name, g.currency, m.id AS member_id,
           (SELECT COUNT(*) FROM members x WHERE x.group_id = g.id) AS n
         FROM members m JOIN groups g ON g.id = m.group_id
         WHERE m.user_id = ? ORDER BY g.created_at DESC LIMIT 50`,
      )
      .bind(userId)
      .all<{ id: string; name: string; currency: string; member_id: string; n: number }>();
    const out: GroupSummary[] = [];
    for (const r of rows.results) {
      const bal = await this.balances(r.id);
      out.push({ id: r.id, name: r.name, currency: r.currency, members: r.n, myBalance: bal.get(r.member_id) ?? 0 });
    }
    return out;
  }

  async createGroup(init: InitData, body: Record<string, unknown>): Promise<string> {
    const name = cleanText(body.name, MAX_NAME);
    const currency = typeof body.currency === "string" && /^[A-Z]{3}$/.test(body.currency) ? body.currency : "EUR";
    const others = Array.isArray(body.members) ? body.members.slice(0, 30).map((n) => cleanText(n, MAX_NAME)) : [];
    const me = await this.getMe(init.user.id);
    const id = randomId();
    const myMember = randomId();
    const stmts = [
      this.db.prepare(`INSERT INTO groups (id, name, currency, invite, created_by) VALUES (?, ?, ?, ?, ?)`).bind(id, name, currency, randomId(12), init.user.id),
      this.db.prepare(`INSERT INTO members (id, group_id, user_id, name) VALUES (?, ?, ?, ?)`).bind(myMember, id, init.user.id, me.firstName),
      ...others.map((n) => this.db.prepare(`INSERT INTO members (id, group_id, user_id, name) VALUES (?, ?, NULL, ?)`).bind(randomId(), id, n)),
    ];
    await this.db.batch(stmts);
    if (init.chatInstance && GROUP_CHATS.has(init.chatType ?? "")) await this.tryBindChat(id, init.chatInstance);
    await this.log(id, init.user.id, "group_created", { name });
    const chat = await this.chatFromStart(init);
    if (chat) {
      await this.linkChat(id, init.user.id, chat);
      // People picked from the group join already tied to their Telegram account.
      const wanted = new Set(Array.isArray(body.people) ? body.people.filter((x): x is number => typeof x === "number") : []);
      const known = (await this.chatPeople(chat.chatId)).filter((p) => wanted.has(p.userId) && p.userId !== init.user.id).slice(0, 30);
      if (known.length) {
        await this.db.batch(
          known.flatMap((p) => [
            this.db.prepare(`INSERT OR IGNORE INTO users (id, first_name) VALUES (?, ?)`).bind(p.userId, p.name),
            this.db.prepare(`INSERT OR IGNORE INTO members (id, group_id, user_id, name) VALUES (?, ?, ?, ?)`).bind(randomId(), id, p.userId, p.name),
          ]),
        );
      }
    }
    return id;
  }

  async rememberChatUser(chatId: number, userId: number, firstName: string): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO chat_users (chat_id, user_id, first_name) VALUES (?, ?, ?)
         ON CONFLICT(chat_id, user_id) DO UPDATE SET first_name = excluded.first_name, seen_at = datetime('now')`,
      )
      .bind(chatId, userId, firstName.slice(0, MAX_NAME) || "?")
      .run();
  }

  async chatPeople(chatId: number): Promise<{ userId: number; name: string }[]> {
    const rows = await this.db.prepare(`SELECT user_id, first_name FROM chat_users WHERE chat_id = ? ORDER BY seen_at DESC LIMIT 50`).bind(chatId).all<{ user_id: number; first_name: string }>();
    return rows.results.map((r) => ({ userId: r.user_id, name: r.first_name }));
  }

  /** The group chat this launch came from (via the bot's button), if any. */
  startChat(init: InitData): Promise<ChatRef | null> {
    return this.chatFromStart(init);
  }

  // ---------- the Telegram group a kitty posts to ----------

  /** Token for the "Apri Pari" button the bot posts in a group chat. */
  async chatToken(chatId: number, title: string | null, lang: Lang): Promise<string> {
    const row = await this.db.prepare(`SELECT token FROM chats WHERE chat_id = ?`).bind(chatId).first<{ token: string }>();
    if (row) {
      await this.db.prepare(`UPDATE chats SET title = ? WHERE chat_id = ?`).bind(title, chatId).run();
      return row.token;
    }
    const token = randomId(12);
    await this.db.prepare(`INSERT INTO chats (chat_id, token, title, lang) VALUES (?, ?, ?, ?)`).bind(chatId, token, title, lang).run();
    return token;
  }

  /** The chat behind an l_<token> start parameter, only when the app was really opened inside a group. */
  private async chatFromStart(init: InitData): Promise<ChatRef | null> {
    if (!init.startParam?.startsWith("l_") || !init.chatInstance || !GROUP_CHATS.has(init.chatType ?? "")) return null;
    const row = await this.db.prepare(`SELECT chat_id, title, lang FROM chats WHERE token = ?`).bind(init.startParam.slice(2)).first<{ chat_id: number; title: string | null; lang: string }>();
    return row ? { chatId: row.chat_id, title: row.title, lang: pickLang(row.lang) } : null;
  }

  private async linkChat(groupId: string, userId: number, chat: ChatRef): Promise<void> {
    const r = await this.db
      .prepare(`UPDATE groups SET tg_chat_id = ?, tg_chat_title = ?, tg_lang = ?, notify = 1 WHERE id = ? AND (tg_chat_id IS NULL OR tg_chat_id != ?)`)
      .bind(chat.chatId, chat.title, chat.lang, groupId, chat.chatId)
      .run();
    if (r.meta.changes) await this.log(groupId, userId, "chat_linked", { title: chat.title });
  }

  /** "/start g_<invite>" sent in a group (the bot was added from the app): links that kitty to the chat. */
  async linkChatByInvite(invite: string, userId: number, chat: ChatRef): Promise<{ name: string } | null> {
    const g = await this.db.prepare(`SELECT id, name FROM groups WHERE invite = ?`).bind(invite).first<{ id: string; name: string }>();
    if (!g || !(await this.myMemberId(g.id, userId))) return null;
    await this.linkChat(g.id, userId, chat);
    return { name: g.name };
  }

  /** True the first time only: the bot asks a chat once to make it admin. */
  async firstAdminHint(chatId: number): Promise<boolean> {
    const r = await this.db.prepare(`INSERT OR IGNORE INTO chat_hints (chat_id) VALUES (?)`).bind(chatId).run();
    return r.meta.changes > 0;
  }

  async markGreeted(chatId: number): Promise<void> {
    await this.db
      .prepare(`INSERT INTO chat_greeted (chat_id) VALUES (?) ON CONFLICT(chat_id) DO UPDATE SET at = datetime('now')`)
      .bind(chatId)
      .run();
  }

  /** Greeted, or linked to a kitty, in the last couple of minutes. */
  async recentlyGreeted(chatId: number): Promise<boolean> {
    const g = await this.db.prepare(`SELECT 1 FROM chat_greeted WHERE chat_id = ? AND at > datetime('now', '-2 minutes')`).bind(chatId).first();
    const l = await this.db.prepare(`SELECT 1 FROM groups WHERE tg_chat_id = ?`).bind(chatId).first();
    return !!g || !!l;
  }

  /** True the first time a private chat starts the bot. */
  async firstTutorial(chatId: number): Promise<boolean> {
    const r = await this.db.prepare(`INSERT OR IGNORE INTO tutorial_seen (chat_id) VALUES (?)`).bind(chatId).run();
    return r.meta.changes > 0;
  }

  /** The bot left or was removed from a chat. */
  async forgetChat(chatId: number): Promise<void> {
    await this.db.batch([
      this.db.prepare(`UPDATE groups SET tg_chat_id = NULL WHERE tg_chat_id = ?`).bind(chatId),
      this.db.prepare(`DELETE FROM chats WHERE chat_id = ?`).bind(chatId),
    ]);
  }

  /** A group became a supergroup and got a new id. */
  async migrateChat(from: number, to: number): Promise<void> {
    await this.db.batch([
      this.db.prepare(`UPDATE groups SET tg_chat_id = ? WHERE tg_chat_id = ?`).bind(to, from),
      this.db.prepare(`UPDATE OR IGNORE chats SET chat_id = ? WHERE chat_id = ?`).bind(to, from),
    ]);
  }

  /** Telegram usernames of the kitty's members who have an account, for mentions in the group. */
  async usernames(groupId: string): Promise<Map<string, string | null>> {
    const rows = await this.db
      .prepare(`SELECT m.id, u.username FROM members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ?`)
      .bind(groupId)
      .all<{ id: string; username: string | null }>();
    return new Map(rows.results.map((r) => [r.id, r.username]));
  }

  /** Where a kitty's news goes, if anywhere. */
  async chatTarget(groupId: string): Promise<{ chatId: number; lang: Lang } | null> {
    const g = await this.db.prepare(`SELECT tg_chat_id, tg_lang, notify FROM groups WHERE id = ?`).bind(groupId).first<{ tg_chat_id: number | null; tg_lang: string | null; notify: number }>();
    return g?.tg_chat_id && g.notify ? { chatId: g.tg_chat_id, lang: pickLang(g.tg_lang ?? undefined) } : null;
  }

  async updateGroup(groupId: string, userId: number, body: Record<string, unknown>) {
    await this.requireMember(groupId, userId);
    if (body.name !== undefined) {
      const name = cleanText(body.name, MAX_NAME);
      await this.db.prepare(`UPDATE groups SET name = ? WHERE id = ?`).bind(name, groupId).run();
      await this.log(groupId, userId, "group_renamed", { name });
    }
    if (body.notify !== undefined) {
      await this.db.prepare(`UPDATE groups SET notify = ? WHERE id = ?`).bind(body.notify === true ? 1 : 0, groupId).run();
    }
    if (body.unlinkChat === true) {
      await this.db.prepare(`UPDATE groups SET tg_chat_id = NULL, tg_chat_title = NULL WHERE id = ?`).bind(groupId).run();
      await this.log(groupId, userId, "chat_unlinked", {});
    }
    if (body.currency !== undefined) {
      const used = await this.db.prepare(`SELECT 1 FROM expenses WHERE group_id = ? LIMIT 1`).bind(groupId).first();
      if (used) throw new HttpError(409, "currency_locked");
      if (typeof body.currency !== "string" || !/^[A-Z]{3}$/.test(body.currency)) throw new HttpError(400, "currency");
      await this.db.prepare(`UPDATE groups SET currency = ? WHERE id = ?`).bind(body.currency, groupId).run();
    }
  }

  /** Only the creator can delete a kitty; everything in it goes. Returns its name for the goodbye message. */
  async deleteGroup(groupId: string, userId: number): Promise<{ name: string }> {
    const g = await this.groupRow(groupId);
    if (g.created_by !== userId) throw new HttpError(403, "not_owner");
    const expenses = `SELECT id FROM expenses WHERE group_id = ?`;
    await this.db.batch([
      this.db.prepare(`DELETE FROM shares WHERE expense_id IN (${expenses})`).bind(groupId),
      this.db.prepare(`DELETE FROM expenses WHERE group_id = ?`).bind(groupId),
      this.db.prepare(`DELETE FROM payments WHERE group_id = ?`).bind(groupId),
      this.db.prepare(`DELETE FROM recurring WHERE group_id = ?`).bind(groupId),
      this.db.prepare(`DELETE FROM activity WHERE group_id = ?`).bind(groupId),
      this.db.prepare(`DELETE FROM members WHERE group_id = ?`).bind(groupId),
      this.db.prepare(`DELETE FROM groups WHERE id = ?`).bind(groupId),
    ]);
    return { name: g.name as string };
  }

  /** Leaving keeps your name and expenses as a placeholder, so nobody else's balance changes. */
  async leaveGroup(groupId: string, userId: number): Promise<void> {
    const g = await this.groupRow(groupId);
    if (g.created_by === userId) throw new HttpError(409, "owner_cannot_leave");
    const member = await this.requireMember(groupId, userId);
    await this.db.prepare(`UPDATE members SET user_id = NULL WHERE id = ?`).bind(member).run();
    await this.log(groupId, userId, "member_left", { member });
  }

  /** Joining requires proof of access: the invite link or opening from the group's own chat. */
  async join(init: InitData, groupId: string, claim: string | null): Promise<string> {
    const g = await this.groupRow(groupId);
    const viaInvite = init.startParam === `g_${g.invite}`;
    const viaChat = !!init.chatInstance && init.chatInstance === g.chat_instance;
    if (!viaInvite && !viaChat) throw new HttpError(403, "no_access");
    const existing = await this.myMemberId(groupId, init.user.id);
    if (existing) return existing;
    await this.upsertUser(init.user);
    if (claim) {
      const r = await this.db
        .prepare(`UPDATE members SET user_id = ? WHERE id = ? AND group_id = ? AND user_id IS NULL`)
        .bind(init.user.id, claim, groupId)
        .run();
      if (!r.meta.changes) throw new HttpError(409, "claimed");
      await this.log(groupId, init.user.id, "member_claimed", { member: claim });
      return claim;
    }
    const id = randomId();
    await this.db.prepare(`INSERT INTO members (id, group_id, user_id, name) VALUES (?, ?, ?, ?)`).bind(id, groupId, init.user.id, init.user.first_name.slice(0, MAX_NAME)).run();
    await this.log(groupId, init.user.id, "member_joined", { name: init.user.first_name });
    return id;
  }

  /** "Sono io" tapped under a notice in the kitty's own Telegram group: claims that placeholder. */
  async claimFromChat(
    memberId: string,
    chatId: number,
    user: { id: number; first_name: string; last_name?: string; username?: string; language_code?: string },
  ): Promise<{ ok: true; name: string; group: string } | { ok: false; reason: "gone" | "taken" | "member" }> {
    const m = await this.db
      .prepare(`SELECT m.id, m.name, m.user_id, g.id AS gid, g.name AS gname FROM members m JOIN groups g ON g.id = m.group_id WHERE m.id = ? AND g.tg_chat_id = ?`)
      .bind(memberId, chatId)
      .first<{ id: string; name: string; user_id: number | null; gid: string; gname: string }>();
    if (!m) return { ok: false, reason: "gone" };
    if (await this.myMemberId(m.gid, user.id)) return { ok: false, reason: "member" };
    if (m.user_id) return { ok: false, reason: "taken" };
    await this.upsertUser(user);
    const r = await this.db.prepare(`UPDATE members SET user_id = ? WHERE id = ? AND user_id IS NULL`).bind(user.id, m.id).run();
    if (!r.meta.changes) return { ok: false, reason: "taken" };
    await this.rememberChatUser(chatId, user.id, user.first_name);
    await this.log(m.gid, user.id, "member_claimed", { member: m.id });
    return { ok: true, name: m.name, group: m.gname };
  }

  async addPlaceholder(groupId: string, userId: number, body: Record<string, unknown>): Promise<string> {
    await this.requireMember(groupId, userId);
    const name = cleanText(body.name, MAX_NAME);
    const count = await this.db.prepare(`SELECT COUNT(*) AS n FROM members WHERE group_id = ?`).bind(groupId).first<{ n: number }>();
    if ((count?.n ?? 0) >= 50) throw new HttpError(400, "too_many");
    const id = randomId();
    await this.db.prepare(`INSERT INTO members (id, group_id, user_id, name) VALUES (?, ?, NULL, ?)`).bind(id, groupId, name).run();
    await this.log(groupId, userId, "member_added", { name });
    return id;
  }

  async renameMember(groupId: string, userId: number, memberId: string, body: Record<string, unknown>) {
    await this.requireMember(groupId, userId);
    const name = cleanText(body.name, MAX_NAME);
    await this.db.prepare(`UPDATE members SET name = ? WHERE id = ? AND group_id = ?`).bind(name, memberId, groupId).run();
  }

  // ---------- expenses ----------

  private async validateExpense(groupId: string, body: Record<string, unknown>): Promise<{ input: ExpenseInput; shares: Share[]; orig: { amount: number; currency: string; rate: number } | null }> {
    const title = cleanText(body.title, MAX_TITLE);
    const amount = body.amount;
    if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0 || amount > MAX_AMOUNT) throw new HttpError(400, "amount");
    const mode = body.mode as SplitMode;
    if (!["equal", "shares", "exact"].includes(mode)) throw new HttpError(400, "mode");
    const date = isDate(body.date) ? body.date : today();
    const ids = new Set(
      (await this.db.prepare(`SELECT id FROM members WHERE group_id = ?`).bind(groupId).all<{ id: string }>()).results.map((r) => r.id),
    );
    const payer = String(body.payer ?? "");
    if (!ids.has(payer)) throw new HttpError(400, "payer");
    if (!Array.isArray(body.parts)) throw new HttpError(400, "parts");
    const parts = body.parts.map((p: { member?: unknown; value?: unknown }) => {
      if (!ids.has(String(p.member)) || typeof p.value !== "number") throw new HttpError(400, "parts");
      return { member: String(p.member), value: p.value };
    });
    // Paid in another currency (Plus): keep what was paid, split the converted amount.
    const g = await this.groupRow(groupId);
    let total = amount;
    let orig: { amount: number; currency: string; rate: number } | null = null;
    if (typeof body.currency === "string" && body.currency !== g.currency) {
      if (!(FX_CURRENCIES as readonly string[]).includes(body.currency)) throw new HttpError(400, "currency");
      if (!plusOf(g).active) throw new HttpError(402, "plus");
      if (mode === "exact") throw new HttpError(400, "exact_fx");
      if (body.recurring === true) throw new HttpError(400, "recurring_fx");
      const rate = await this.fxRate(date, body.currency, g.currency as string);
      total = Math.round(amount * rate);
      if (total <= 0 || total > MAX_AMOUNT) throw new HttpError(400, "amount");
      orig = { amount, currency: body.currency, rate };
    }
    let shares: Share[];
    try {
      shares = splitAmount(total, mode, parts);
    } catch (e) {
      throw new HttpError(400, `split_${(e as Error).message}`);
    }
    const category = body.category == null || body.category === "" ? null : body.category;
    if (category !== null && !isCategory(category) && !(await this.hasLabel(groupId, category))) throw new HttpError(400, "category");
    return { input: { title, amount: total, payer, mode, parts, date, recurring: body.recurring === true, category: category as string | null }, shares, orig };
  }

  private shareStatements(expenseId: string, input: ExpenseInput, shares: Share[]) {
    const valueOf = new Map(input.parts.map((p) => [p.member, p.value]));
    return shares.map((s) =>
      this.db.prepare(`INSERT INTO shares (expense_id, member_id, amount, value) VALUES (?, ?, ?, ?)`).bind(expenseId, s.member, s.amount, valueOf.get(s.member) ?? 1),
    );
  }

  async addExpense(groupId: string, userId: number, body: Record<string, unknown>): Promise<{ id: string; people: number }> {
    await this.requireMember(groupId, userId);
    const { input, shares, orig } = await this.validateExpense(groupId, body);
    const id = randomId();
    let recurringId: string | null = null;
    const stmts = [];
    if (input.recurring) {
      recurringId = randomId();
      const day = Number(input.date.slice(8, 10));
      stmts.push(
        this.db
          .prepare(`INSERT INTO recurring (id, group_id, title, amount, payer, mode, parts, day, next_date, created_by, category) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
          .bind(recurringId, groupId, input.title, input.amount, input.payer, input.mode, JSON.stringify(input.parts), day, nextMonthDate(input.date, day), userId, input.category ?? null),
      );
    }
    stmts.push(
      this.db
        .prepare(`INSERT INTO expenses (id, group_id, title, amount, payer, mode, date, recurring_id, created_by, category, orig_amount, orig_currency, fx_rate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(id, groupId, input.title, input.amount, input.payer, input.mode, input.date, recurringId, userId, input.category ?? null, orig?.amount ?? null, orig?.currency ?? null, orig?.rate ?? null),
      ...this.shareStatements(id, input, shares),
    );
    await this.db.batch(stmts);
    await this.log(groupId, userId, "expense_added", { expense: id, title: input.title, amount: input.amount, recurring: !!recurringId });
    return { id, people: shares.length };
  }

  async updateExpense(groupId: string, userId: number, expenseId: string, body: Record<string, unknown>) {
    await this.requireMember(groupId, userId);
    const old = await this.db.prepare(`SELECT title, amount FROM expenses WHERE id = ? AND group_id = ? AND deleted_at IS NULL`).bind(expenseId, groupId).first<{ title: string; amount: number }>();
    if (!old) throw new HttpError(404, "expense");
    const { input, shares, orig } = await this.validateExpense(groupId, body);
    await this.db.batch([
      this.db
        .prepare(`UPDATE expenses SET title = ?, amount = ?, payer = ?, mode = ?, date = ?, category = ?, orig_amount = ?, orig_currency = ?, fx_rate = ? WHERE id = ?`)
        .bind(input.title, input.amount, input.payer, input.mode, input.date, input.category ?? null, orig?.amount ?? null, orig?.currency ?? null, orig?.rate ?? null, expenseId),
      this.db.prepare(`DELETE FROM shares WHERE expense_id = ?`).bind(expenseId),
      ...this.shareStatements(expenseId, input, shares),
    ]);
    await this.log(groupId, userId, "expense_edited", { expense: expenseId, title: input.title, before: old.amount, amount: input.amount });
    return { title: input.title, before: old.amount, amount: input.amount };
  }

  async deleteExpense(groupId: string, userId: number, expenseId: string, restore = false) {
    await this.requireMember(groupId, userId);
    const e = await this.db.prepare(`SELECT title, amount FROM expenses WHERE id = ? AND group_id = ?`).bind(expenseId, groupId).first<{ title: string; amount: number }>();
    if (!e) throw new HttpError(404, "expense");
    await this.db.prepare(`UPDATE expenses SET deleted_at = ${restore ? "NULL" : "datetime('now')"} WHERE id = ?`).bind(expenseId).run();
    await this.log(groupId, userId, restore ? "expense_restored" : "expense_deleted", { expense: expenseId, title: e.title, amount: e.amount });
    return e;
  }

  async stopRecurring(groupId: string, userId: number, recurringId: string) {
    await this.requireMember(groupId, userId);
    const r = await this.db.prepare(`UPDATE recurring SET active = 0 WHERE id = ? AND group_id = ?`).bind(recurringId, groupId).run();
    if (!r.meta.changes) throw new HttpError(404, "recurring");
    await this.log(groupId, userId, "recurring_stopped", { recurring: recurringId });
  }

  // ---------- payments ----------

  async addPayment(groupId: string, userId: number, body: Record<string, unknown>): Promise<{ id: string; status: "pending" | "confirmed"; notifyUser: number | null; from: string; to: string; amount: number }> {
    const mine = await this.requireMember(groupId, userId);
    const from = String(body.from ?? "");
    const to = String(body.to ?? "");
    const amount = body.amount;
    if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0 || amount > MAX_AMOUNT) throw new HttpError(400, "amount");
    if (from === to) throw new HttpError(400, "same");
    const rows = (await this.db.prepare(`SELECT id, user_id FROM members WHERE group_id = ? AND id IN (?, ?)`).bind(groupId, from, to).all<{ id: string; user_id: number | null }>()).results;
    if (rows.length !== 2) throw new HttpError(400, "members");
    const toRow = rows.find((r) => r.id === to)!;
    let status: "pending" | "confirmed";
    if (mine === to) status = "confirmed";
    else if (mine === from) status = toRow.user_id ? "pending" : "confirmed"; // a placeholder can't confirm
    else if (!toRow.user_id) status = "confirmed"; // tracking money handed to someone not on Telegram
    else throw new HttpError(403, "not_party");
    const id = randomId();
    await this.db
      .prepare(`INSERT INTO payments (id, group_id, from_member, to_member, amount, status, created_by, confirmed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ${status === "confirmed" ? "datetime('now')" : "NULL"})`)
      .bind(id, groupId, from, to, amount, status, userId)
      .run();
    await this.log(groupId, userId, status === "confirmed" ? "payment_confirmed" : "payment_added", { payment: id, from, to, amount });
    return { id, status, notifyUser: status === "pending" ? toRow.user_id : null, from, to, amount };
  }

  async resolvePayment(groupId: string, userId: number, paymentId: string, accept: boolean) {
    const mine = await this.requireMember(groupId, userId);
    const p = await this.db.prepare(`SELECT * FROM payments WHERE id = ? AND group_id = ?`).bind(paymentId, groupId).first<Record<string, unknown>>();
    if (!p || p.status !== "pending") throw new HttpError(404, "payment");
    // The receiver confirms or rejects; the sender can withdraw.
    if (accept && p.to_member !== mine) throw new HttpError(403, "not_receiver");
    if (!accept && p.to_member !== mine && p.from_member !== mine) throw new HttpError(403, "not_party");
    if (accept) await this.db.prepare(`UPDATE payments SET status = 'confirmed', confirmed_at = datetime('now') WHERE id = ?`).bind(paymentId).run();
    else await this.db.prepare(`DELETE FROM payments WHERE id = ?`).bind(paymentId).run();
    await this.log(groupId, userId, accept ? "payment_confirmed" : "payment_rejected", { payment: paymentId, from: p.from_member, to: p.to_member, amount: p.amount });
    return { from: p.from_member as string, to: p.to_member as string, amount: p.amount as number };
  }

  // ---------- state ----------

  private async loadExpenses(groupId: string, includeDeleted: boolean): Promise<Expense[]> {
    const rows = (
      await this.db
        .prepare(`SELECT * FROM expenses WHERE group_id = ? ${includeDeleted ? "" : "AND deleted_at IS NULL"} ORDER BY date DESC, created_at DESC LIMIT 500`)
        .bind(groupId)
        .all<Record<string, unknown>>()
    ).results;
    const shareRows = (
      await this.db
        .prepare(`SELECT s.* FROM shares s JOIN expenses e ON e.id = s.expense_id WHERE e.group_id = ?`)
        .bind(groupId)
        .all<{ expense_id: string; member_id: string; amount: number; value: number }>()
    ).results;
    const byExpense = new Map<string, { member: string; amount: number; value: number }[]>();
    for (const s of shareRows) {
      const list = byExpense.get(s.expense_id) ?? [];
      list.push({ member: s.member_id, amount: s.amount, value: s.value });
      byExpense.set(s.expense_id, list);
    }
    return rows.map((r) => ({
      id: r.id as string,
      title: r.title as string,
      amount: r.amount as number,
      payer: r.payer as string,
      mode: r.mode as SplitMode,
      date: r.date as string,
      shares: byExpense.get(r.id as string) ?? [],
      recurringId: (r.recurring_id as string) ?? null,
      createdBy: (r.created_by as number) ?? null,
      deleted: !!r.deleted_at,
      category: (r.category as string) ?? null,
      orig: r.orig_currency ? { amount: r.orig_amount as number, currency: r.orig_currency as string, rate: r.fx_rate as number } : null,
    }));
  }

  private async loadPayments(groupId: string): Promise<Payment[]> {
    const rows = (await this.db.prepare(`SELECT * FROM payments WHERE group_id = ? ORDER BY created_at DESC`).bind(groupId).all<Record<string, unknown>>()).results;
    return rows.map((r) => ({
      id: r.id as string,
      from: r.from_member as string,
      to: r.to_member as string,
      amount: r.amount as number,
      status: r.status as "pending" | "confirmed",
      createdAt: r.created_at as string,
    }));
  }

  async balances(groupId: string): Promise<Map<string, number>> {
    const members = (await this.db.prepare(`SELECT id FROM members WHERE group_id = ?`).bind(groupId).all<{ id: string }>()).results.map((m) => m.id);
    const expenses = await this.loadExpenses(groupId, false);
    const payments = (await this.loadPayments(groupId)).filter((p) => p.status === "confirmed");
    return computeBalances(members, expenses, payments);
  }

  /** Undo a confirmed payment: allowed to the two people involved and to the kitty's creator. */
  async cancelPayment(groupId: string, userId: number, paymentId: string) {
    const mine = await this.requireMember(groupId, userId);
    const g = await this.groupRow(groupId);
    const p = await this.db.prepare(`SELECT * FROM payments WHERE id = ? AND group_id = ? AND status = 'confirmed'`).bind(paymentId, groupId).first<Record<string, unknown>>();
    if (!p) throw new HttpError(404, "payment");
    if (p.from_member !== mine && p.to_member !== mine && g.created_by !== userId) throw new HttpError(403, "not_party");
    await this.db.prepare(`DELETE FROM payments WHERE id = ?`).bind(paymentId).run();
    await this.log(groupId, userId, "payment_cancelled", { payment: paymentId, from: p.from_member, to: p.to_member, amount: p.amount });
    return { from: p.from_member as string, to: p.to_member as string, amount: p.amount as number };
  }

  // ---------- Pari Plus, Stars and tips ----------

  /** Pari's author gets Plus "forever" on every kitty they are in. Idempotent. */
  async ownerPerk(userId: number): Promise<void> {
    await this.db
      .prepare(`UPDATE groups SET plus_until = ?, plus_by = ? WHERE id IN (SELECT group_id FROM members WHERE user_id = ?) AND (plus_until IS NULL OR plus_until <> ?)`)
      .bind(PLUS_FOREVER, userId, userId, PLUS_FOREVER)
      .run();
  }

  /** Name and Plus state of a kitty, for the bot's "activate Plus" message (no membership needed: anyone may give it). */
  async plusTarget(groupId: string): Promise<{ name: string; forever: boolean } | null> {
    const g = await this.db.prepare(`SELECT * FROM groups WHERE id = ?`).bind(groupId).first<Record<string, unknown>>();
    return g ? { name: g.name as string, forever: plusOf(g).forever } : null;
  }

  async isPlus(groupId: string): Promise<boolean> {
    return plusOf(await this.groupRow(groupId)).active;
  }

  /** What an invoice payload stands for, checked again before Telegram takes the Stars. */
  async checkPayload(payload: string, userId: number, total: number): Promise<{ ok: true } | { ok: false; reason: string }> {
    const p = parsePayload(payload);
    if (!p || p.userId !== userId) return { ok: false, reason: "payload" };
    if (p.kind === "tip") return (TIP_AMOUNTS as readonly number[]).includes(total) ? { ok: true } : { ok: false, reason: "amount" };
    if (total !== PLUS_PRICES[p.plan]) return { ok: false, reason: "amount" };
    const g = await this.db.prepare(`SELECT * FROM groups WHERE id = ?`).bind(p.groupId).first<Record<string, unknown>>();
    if (!g) return { ok: false, reason: "group" };
    if (plusOf(g).forever) return { ok: false, reason: "already" };
    return { ok: true };
  }

  /** Records a successful Stars payment once (renewals arrive as new payments). */
  async recordStars(pay: { charge: string; userId: number; payload: string; total: number; expires?: number; recurring?: boolean }) {
    const p = parsePayload(pay.payload);
    if (!p) return null;
    const dup = await this.db
      .prepare(`INSERT OR IGNORE INTO star_payments (charge_id, user_id, group_id, kind, amount, payload) VALUES (?, ?, ?, ?, ?, ?)`)
      .bind(pay.charge, pay.userId, p.kind === "plus" ? p.groupId : null, p.kind === "plus" ? `plus_${p.plan}` : "tip", pay.total, pay.payload)
      .run();
    if (!dup.meta.changes) return null;
    if (p.kind === "tip") {
      await this.db.prepare(`UPDATE users SET supporter = 1 WHERE id = ?`).bind(pay.userId).run();
      return { kind: "tip" as const };
    }
    const g = await this.db.prepare(`SELECT * FROM groups WHERE id = ?`).bind(p.groupId).first<Record<string, unknown>>();
    if (!g) return null;
    const before = plusOf(g);
    let until: string;
    if (p.plan === "forever") until = PLUS_FOREVER;
    else {
      const paidUntil = pay.expires ? new Date(pay.expires * 1000) : new Date(Date.now() + 30 * 86400000);
      until = before.forever ? PLUS_FOREVER : [paidUntil.toISOString(), (g.plus_until as string) ?? ""].sort().at(-1)!;
    }
    await this.db.prepare(`UPDATE groups SET plus_until = ?, plus_by = ? WHERE id = ?`).bind(until, pay.userId, p.groupId).run();
    if (!pay.recurring) await this.log(p.groupId, pay.userId, "plus_activated", { plan: p.plan });
    return { kind: "plus" as const, groupId: p.groupId, plan: p.plan, until, renewal: !!pay.recurring && before.active };
  }

  /** Asks once, after a first payment, whether to appear on the public supporters list. */
  async needsListingQuestion(userId: number): Promise<boolean> {
    const r = await this.db.prepare(`SELECT listing FROM users WHERE id = ?`).bind(userId).first<{ listing: string | null }>();
    return !!r && r.listing === null;
  }

  async setListing(userId: number, listing: "username" | "name" | "no"): Promise<void> {
    await this.db.prepare(`UPDATE users SET listing = ? WHERE id = ?`).bind(listing, userId).run();
  }

  /** Everyone who gave Stars, biggest first; only people who said yes get a public name. */
  async supporters(): Promise<{ tier: Tier; name: string | null }[]> {
    const rows = await this.db
      .prepare(
        `SELECT u.first_name, u.username, u.listing, SUM(p.amount) AS total
         FROM star_payments p JOIN users u ON u.id = p.user_id
         GROUP BY p.user_id ORDER BY total DESC, MIN(p.created_at) LIMIT 500`,
      )
      .all<{ first_name: string; username: string | null; listing: string | null; total: number }>();
    return rows.results.map((r) => ({
      tier: tierOf(r.total),
      name: r.listing === "username" ? (r.username ? `@${r.username}` : r.first_name) : r.listing === "name" ? r.first_name : null,
    }));
  }

  // ---------- the kitty's own labels (Plus) ----------

  async labels(groupId: string) {
    const rows = await this.db.prepare(`SELECT id, emoji, name FROM group_labels WHERE group_id = ? ORDER BY created_at`).bind(groupId).all<{ id: string; emoji: string; name: string }>();
    return rows.results;
  }

  private async hasLabel(groupId: string, id: unknown): Promise<boolean> {
    if (typeof id !== "string" || !id.startsWith("c_")) return false;
    return !!(await this.db.prepare(`SELECT 1 FROM group_labels WHERE id = ? AND group_id = ?`).bind(id, groupId).first());
  }

  async addLabel(groupId: string, userId: number, body: Record<string, unknown>) {
    await this.requireMember(groupId, userId);
    if (!(await this.isPlus(groupId))) throw new HttpError(402, "plus");
    const emoji = typeof body.emoji === "string" ? body.emoji.trim() : "";
    const graphemes = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(emoji)];
    if (graphemes.length !== 1 || !/\p{Extended_Pictographic}/u.test(emoji)) throw new HttpError(400, "emoji");
    const name = cleanText(body.name, 24);
    const count = await this.db.prepare(`SELECT COUNT(*) AS n FROM group_labels WHERE group_id = ?`).bind(groupId).first<{ n: number }>();
    if ((count?.n ?? 0) >= MAX_LABELS) throw new HttpError(400, "labels_full");
    const id = `c_${randomId(6)}`;
    await this.db.prepare(`INSERT INTO group_labels (id, group_id, emoji, name) VALUES (?, ?, ?, ?)`).bind(id, groupId, emoji, name).run();
    return id;
  }

  async deleteLabel(groupId: string, userId: number, labelId: string) {
    await this.requireMember(groupId, userId);
    await this.db.batch([
      this.db.prepare(`DELETE FROM group_labels WHERE id = ? AND group_id = ?`).bind(labelId, groupId),
      this.db.prepare(`UPDATE expenses SET category = NULL WHERE group_id = ? AND category = ?`).bind(groupId, labelId),
      this.db.prepare(`UPDATE recurring SET category = NULL WHERE group_id = ? AND category = ?`).bind(groupId, labelId),
    ]);
  }

  // ---------- exchange rates (ECB, via frankfurter.app) ----------

  async fxRate(date: string, base: string, quote: string): Promise<number> {
    if (base === quote) return 1;
    const day = date > today() ? today() : date;
    const cached = await this.db.prepare(`SELECT rate FROM fx_rates WHERE day = ? AND base = ? AND quote = ?`).bind(day, base, quote).first<{ rate: number }>();
    if (cached) return cached.rate;
    const res = await this.fetcher(`https://api.frankfurter.app/${day === today() ? "latest" : day}?from=${base}&to=${quote}`).catch(() => null);
    const rate = res?.ok ? ((await res.json()) as { rates?: Record<string, number> }).rates?.[quote] : undefined;
    if (!rate || !(rate > 0)) throw new HttpError(502, "fx");
    // Today's rate can still move: only past days are cached.
    if (day !== today()) await this.db.prepare(`INSERT OR REPLACE INTO fx_rates (day, base, quote, rate) VALUES (?, ?, ?, ?)`).bind(day, base, quote, rate).run();
    return rate;
  }

  /** Counts a receipt read; false once the kitty's daily allowance is used. */
  async takeReceipt(groupId: string): Promise<boolean> {
    const day = today();
    const row = await this.db
      .prepare(`INSERT INTO usage (group_id, day, kind, n) VALUES (?, ?, 'receipt', 1) ON CONFLICT(group_id, day, kind) DO UPDATE SET n = n + 1 RETURNING n`)
      .bind(groupId, day)
      .first<{ n: number }>();
    return (row?.n ?? 1) <= RECEIPTS_PER_DAY;
  }

  async groupState(groupId: string, userId: number): Promise<GroupState> {
    const g = await this.groupRow(groupId);
    const myMemberId = await this.myMemberId(groupId, userId);
    const memberRows = (
      await this.db
        .prepare(
          `SELECT m.id, m.name, m.user_id, u.photo_url, u.paypal, u.revolut, u.iban, u.can_dm, u.supporter
           FROM members m LEFT JOIN users u ON u.id = m.user_id
           WHERE m.group_id = ? ORDER BY m.created_at, m.rowid`,
        )
        .bind(groupId)
        .all<Record<string, unknown>>()
    ).results;
    // Payment details are only visible to members of the group.
    const visible = !!myMemberId;
    const members: Member[] = memberRows.map((r) => ({
      id: r.id as string,
      name: r.name as string,
      userId: (r.user_id as number) ?? null,
      isMe: r.user_id === userId,
      photo: (r.photo_url as string) ?? null,
      paypal: visible ? ((r.paypal as string) ?? null) : null,
      revolut: visible ? ((r.revolut as string) ?? null) : null,
      iban: visible ? ((r.iban as string) ?? null) : null,
      canDm: r.can_dm === 1,
      supporter: r.supporter === 1,
    }));
    if (!visible) {
      // Not a member yet: only what is needed to pick "who am I".
      return {
        id: groupId,
        name: g.name as string,
        currency: g.currency as string,
        invite: "",
        boundToChat: !!g.chat_instance,
        chat: null,
        isOwner: false,
        plus: { active: false, until: null, forever: false },
        labels: [],
        members,
        myMemberId: null,
        expenses: [],
        payments: [],
        recurring: [],
        balances: {},
        plan: [],
        naiveCount: 0,
        stats: { myShareMonth: 0, myPaidMonth: 0, groupMonth: 0 },
      };
    }
    const all = await this.loadExpenses(groupId, true);
    const live = all.filter((e) => !e.deleted);
    const payments = await this.loadPayments(groupId);
    const bal = computeBalances(
      members.map((m) => m.id),
      live,
      payments.filter((p) => p.status === "confirmed"),
    );
    const recurring: Recurring[] = (
      await this.db.prepare(`SELECT * FROM recurring WHERE group_id = ? AND active = 1 ORDER BY day`).bind(groupId).all<Record<string, unknown>>()
    ).results.map((r) => ({
      id: r.id as string,
      title: r.title as string,
      amount: r.amount as number,
      payer: r.payer as string,
      mode: r.mode as SplitMode,
      day: r.day as number,
      nextDate: r.next_date as string,
      category: (r.category as string) ?? null,
    }));
    const month = today().slice(0, 7);
    const monthExpenses = live.filter((e) => e.date.startsWith(month));
    return {
      id: groupId,
      name: g.name as string,
      currency: g.currency as string,
      invite: g.invite as string,
      boundToChat: !!g.chat_instance,
      chat: g.tg_chat_id ? { title: (g.tg_chat_title as string) ?? null, notify: g.notify === 1 } : null,
      isOwner: g.created_by === userId,
      plus: plusOf(g),
      labels: await this.labels(groupId),
      members,
      myMemberId,
      expenses: all.filter((e) => !e.deleted || all.indexOf(e) < 500),
      payments,
      recurring,
      balances: Object.fromEntries(bal),
      plan: settle(bal),
      naiveCount: naiveTransferCount(live),
      stats: {
        myShareMonth: monthExpenses.reduce((s, e) => s + (e.shares.find((x) => x.member === myMemberId)?.amount ?? 0), 0),
        myPaidMonth: monthExpenses.filter((e) => e.payer === myMemberId).reduce((s, e) => s + e.amount, 0),
        groupMonth: monthExpenses.reduce((s, e) => s + e.amount, 0),
      },
    };
  }

  async activity(groupId: string, userId: number): Promise<Activity[]> {
    await this.requireMember(groupId, userId);
    const rows = (
      await this.db
        .prepare(
          `SELECT a.*, u.first_name FROM activity a LEFT JOIN users u ON u.id = a.user_id
           WHERE a.group_id = ? ORDER BY a.created_at DESC, a.rowid DESC LIMIT 100`,
        )
        .bind(groupId)
        .all<Record<string, unknown>>()
    ).results;
    return rows.map((r) => ({
      id: r.id as string,
      kind: r.kind as string,
      userName: (r.first_name as string) ?? null,
      data: JSON.parse((r.data as string) || "{}"),
      createdAt: r.created_at as string,
    }));
  }

  async memberUser(groupId: string, memberId: string): Promise<{ userId: number | null; name: string; canDm: boolean; lang: Lang } | null> {
    const r = await this.db
      .prepare(`SELECT m.name, m.user_id, u.can_dm, u.lang FROM members m LEFT JOIN users u ON u.id = m.user_id WHERE m.id = ? AND m.group_id = ?`)
      .bind(memberId, groupId)
      .first<Record<string, unknown>>();
    if (!r) return null;
    return { userId: (r.user_id as number) ?? null, name: r.name as string, canDm: r.can_dm === 1, lang: pickLang(r.lang as string) };
  }

  /** Reminders are limited to one per pair every 12 hours. */
  async canRemind(groupId: string, userId: number, memberId: string): Promise<boolean> {
    const r = await this.db
      .prepare(`SELECT 1 FROM activity WHERE group_id = ? AND user_id = ? AND kind = 'reminder' AND json_extract(data, '$.member') = ? AND created_at > datetime('now', '-12 hours')`)
      .bind(groupId, userId, memberId)
      .first();
    return !r;
  }

  async logReminder(groupId: string, userId: number, memberId: string, viaDm: boolean) {
    await this.log(groupId, userId, "reminder", { member: memberId, dm: viaDm });
  }

  // ---------- recurring (cron) ----------

  async dueRecurring(date: string) {
    return (
      await this.db.prepare(`SELECT * FROM recurring WHERE active = 1 AND next_date <= ? LIMIT 200`).bind(date).all<Record<string, unknown>>()
    ).results;
  }

  /** Creates the expense for one due recurring item and moves it to next month. */
  async runRecurring(r: Record<string, unknown>): Promise<{ groupId: string; expenseId: string; shares: Share[]; createdBy: number | null } | null> {
    const groupId = r.group_id as string;
    const memberIds = new Set(
      (await this.db.prepare(`SELECT id FROM members WHERE group_id = ?`).bind(groupId).all<{ id: string }>()).results.map((m) => m.id),
    );
    const parts = (JSON.parse(r.parts as string) as { member: string; value: number }[]).filter((p) => memberIds.has(p.member));
    const date = r.next_date as string;
    const next = nextMonthDate(date, r.day as number);
    let shares: Share[];
    try {
      if (!memberIds.has(r.payer as string)) throw new Error("payer");
      shares = splitAmount(r.amount as number, r.mode as SplitMode, parts);
    } catch {
      await this.db.prepare(`UPDATE recurring SET active = 0 WHERE id = ?`).bind(r.id).run();
      return null;
    }
    const id = randomId();
    const valueOf = new Map(parts.map((p) => [p.member, p.value]));
    await this.db.batch([
      this.db.prepare(`UPDATE recurring SET next_date = ? WHERE id = ? AND next_date = ?`).bind(next, r.id, date),
      this.db
        .prepare(`INSERT INTO expenses (id, group_id, title, amount, payer, mode, date, recurring_id, created_by, category) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`)
        .bind(id, groupId, r.title, r.amount, r.payer, r.mode, date, r.id, (r.category as string) ?? null),
      ...shares.map((s) =>
        this.db.prepare(`INSERT INTO shares (expense_id, member_id, amount, value) VALUES (?, ?, ?, ?)`).bind(id, s.member, s.amount, valueOf.get(s.member) ?? 1),
      ),
    ]);
    await this.log(groupId, null, "recurring_run", { expense: id, title: r.title, amount: r.amount });
    return { groupId, expenseId: id, shares, createdBy: (r.created_by as number) ?? null };
  }
}

// ---------- Plus helpers ----------

function plusOf(g: Record<string, unknown>): GroupState["plus"] {
  const until = (g.plus_until as string) ?? null;
  const forever = until === PLUS_FOREVER;
  return { active: !!until && until > new Date().toISOString(), until: forever ? null : until, forever };
}

type Payload = { kind: "plus"; groupId: string; plan: PlusPlan; userId: number } | { kind: "tip"; userId: number };

/** Invoice payloads: "plus:<group>:<month|forever>:<user>" or "tip:<user>". */
export function parsePayload(payload: string): Payload | null {
  const p = payload.split(":");
  if (p[0] === "plus" && p.length === 4 && (p[2] === "month" || p[2] === "forever") && /^\d+$/.test(p[3])) return { kind: "plus", groupId: p[1], plan: p[2], userId: Number(p[3]) };
  if (p[0] === "tip" && p.length === 2 && /^\d+$/.test(p[1])) return { kind: "tip", userId: Number(p[1]) };
  return null;
}

export type Tier = "diamond" | "gold" | "star";
/** Stars given in total → tier on the supporters list. */
export function tierOf(total: number): Tier {
  return total >= 1000 ? "diamond" : total >= 250 ? "gold" : "star";
}
