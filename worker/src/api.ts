// HTTP API for the Mini App. Every request carries Telegram initData in the Authorization header.
import { pickLang, type GroupState } from "../../shared/types";
import { categoryEmoji } from "../../shared/categories";
import { FX_CURRENCIES, PLUS_PERIOD_SECONDS, PLUS_PRICES, TIP_AMOUNTS, TIP_NAMES } from "../../shared/plus";
import { readReceipt } from "./receipt";
import { isWebUser, validateInitData, verifyLoginWidget, type InitData } from "./auth";
import { buildCard, memberName, mention, money, notifyGroup, openKeyboard, prepareShare, type ShareKind } from "./bot";
import type { Env } from "./env";
import { HttpError, Service } from "./service";
import { plusInvoice } from "./plus";
import { Bot, escapeHtml } from "./telegram";
import { TEXTS } from "./texts";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export async function handleApi(req: Request, env: Env, svc: Service, bot: Bot): Promise<Response> {
  const url = new URL(req.url);
  let body: Record<string, unknown> = {};
  if (req.method !== "GET") {
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
  }

  try {
    // Pari from a plain browser: these two need no identity yet.
    if (url.pathname.startsWith("/api/web/")) {
      const res = await webPublic(req, url.pathname.slice(8), body, svc, env);
      if (res) return res;
    }
    const init = await authenticate(req, env, svc);
    if (!init) return json({ error: "unauthorized" }, 401);
    return await route(req.method, url.pathname.replace(/^\/api/, ""), init, body, env, svc, bot);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.code }, e.status);
    console.error(e);
    return json({ error: "server" }, 500);
  }
}


export function isOwner(env: Env, userId: number): boolean {
  return (env.PLUS_OWNERS ?? "").split(",").map((x) => Number(x.trim())).includes(userId);
}

/** Telegram users send the Mini App's signed launch data; browser users send their secret. */
async function authenticate(req: Request, env: Env, svc: Service): Promise<InitData | null> {
  const auth = req.headers.get("authorization") ?? "";
  if (auth.startsWith("tma ")) return validateInitData(auth.slice(4), env.BOT_TOKEN);
  if (!auth.startsWith("web ")) return null;
  const user = await svc.webUser(auth.slice(4).trim());
  if (!user) return null;
  // A browser opened on /c/<invite> carries that invite, like Telegram's start parameter.
  const start = req.headers.get("x-pari-start");
  return { user, chatInstance: null, chatType: null, startParam: start && /^g_[A-Za-z0-9_-]{6,32}$/.test(start) ? start : null, authDate: Math.floor(Date.now() / 1000) };
}

async function webPublic(req: Request, path: string, body: Record<string, unknown>, svc: Service, env: Env): Promise<Response | null> {
  const seg = path.split("/").filter(Boolean);
  if (req.method === "GET" && seg[0] === "invite" && seg[1]) {
    const info = await svc.inviteInfo(seg[1]);
    return info ? json(info) : json({ error: "group" }, 404);
  }
  if (req.method === "POST" && seg[0] === "telegram") {
    // "Log in with Telegram" on the website. A browser-only identity already on this device is folded in.
    const raw = body.auth && typeof body.auth === "object" ? (body.auth as Record<string, unknown>) : {};
    const user = await verifyLoginWidget(raw, env.BOT_TOKEN);
    if (!user) throw new HttpError(401, "telegram_login");
    await svc.upsertUser({ ...user, language_code: typeof body.lang === "string" ? body.lang : undefined });
    const auth = req.headers.get("authorization") ?? "";
    const current = auth.startsWith("web ") ? await svc.webUser(auth.slice(4).trim()) : null;
    if (current && current.id < 0) await svc.mergeWebUser(current.id, user.id);
    return json({ token: await svc.createWebSession(user.id) });
  }
  if (req.method === "POST" && seg[0] === "start") {
    const lang = pickLang(typeof body.lang === "string" ? body.lang : undefined);
    const invite = typeof body.invite === "string" ? body.invite : null;
    const claim = typeof body.claim === "string" ? body.claim : null;
    const info = invite ? await svc.inviteInfo(invite) : null;
    if (invite && !info) throw new HttpError(404, "group");
    let name = typeof body.name === "string" ? body.name.replace(/\s+/g, " ").trim().slice(0, 40) : "";
    if (claim) {
      const m = info?.members.find((x) => x.id === claim);
      if (!m) throw new HttpError(404, "member");
      if (m.claimed) throw new HttpError(409, "claimed");
      name = m.name;
    }
    if (!name) throw new HttpError(400, "name");
    if (!(await svc.takeWebStart(req.headers.get("cf-connecting-ip") ?? "unknown"))) throw new HttpError(429, "too_many");
    const { userId, token } = await svc.createWebUser(name, lang);
    let group: string | null = null;
    if (info) {
      const init: InitData = { user: { id: userId, first_name: name, language_code: lang }, chatInstance: null, chatType: null, startParam: `g_${invite}`, authDate: 0 };
      await svc.join(init, info.group, claim);
      group = info.group;
    }
    return json({ token, group });
  }
  return null;
}

async function route(method: string, path: string, init: InitData, body: Record<string, unknown>, env: Env, svc: Service, bot: Bot): Promise<Response> {
  const uid = init.user.id;
  const seg = path.split("/").filter(Boolean);
  // The author's kitties are Plus: refreshed whenever they open Pari, create or join a kitty.
  if (isOwner(env, uid) && ((method === "GET" && path === "/bootstrap") || method === "POST")) await svc.ownerPerk(uid);
  // Stars and private messages from the bot exist only for Telegram accounts.
  if (isWebUser(uid) && (path === "/tip" || path === "/me/dm" || (seg[0] === "groups" && seg[2] === "plus" && method === "POST"))) {
    throw new HttpError(400, "telegram_only");
  }

  if (method === "GET" && path === "/bootstrap") {
    const b = await svc.bootstrap(init);
    const chat = b.chatWithoutGroup ? await svc.startChat(init) : null;
    if (chat) {
      // Telegram gives bots no member list: offer the admins and whoever used Pari in this chat.
      const admins = await bot.call<{ user: { id: number; first_name: string; is_bot: boolean } }[]>("getChatAdministrators", { chat_id: chat.chatId }).catch(() => []);
      for (const a of Array.isArray(admins) ? admins : []) if (a.user && !a.user.is_bot) await svc.rememberChatUser(chat.chatId, a.user.id, a.user.first_name);
      b.chatPeople = (await svc.chatPeople(chat.chatId)).filter((p) => p.userId !== uid);
      const size = await bot.call<number>("getChatMemberCount", { chat_id: chat.chatId }).catch(() => null);
      b.chatSize = typeof size === "number" ? size : null;
      b.chatTitle = chat.title;
    }
    if (isOwner(env, uid)) b.admin = true;
    return json(b);
  }
  if (method === "GET" && path === "/stats") {
    if (!isOwner(env, uid)) throw new HttpError(403, "forbidden");
    return json(await svc.stats());
  }
  if (method === "PUT" && path === "/me") return json(await svc.updateMe(uid, body));
  if (method === "GET" && path.startsWith("/fx")) {
    const q = new URL(`https://x${path}`).searchParams;
    const from = q.get("from") ?? "", to = q.get("to") ?? "", date = q.get("date") ?? "";
    if (!(FX_CURRENCIES as readonly string[]).includes(from) || !(FX_CURRENCIES as readonly string[]).includes(to)) throw new HttpError(400, "currency");
    return json({ rate: await svc.fxRate(/^\d{4}-\d{2}-\d{2}$/.test(date) ? date : new Date().toISOString().slice(0, 10), from, to) });
  }
  if (method === "POST" && path === "/tip") {
    const stars = Number(body.stars);
    if (!(TIP_AMOUNTS as readonly number[]).includes(stars)) throw new HttpError(400, "amount");
    const lang = (await svc.getMe(uid)).lang;
    const t = TEXTS[lang];
    const name = TIP_NAMES[lang][stars as (typeof TIP_AMOUNTS)[number]];
    const url = await bot.call<string>("createInvoiceLink", {
      title: name,
      description: t.tipDesc,
      payload: `tip:${uid}`,
      currency: "XTR",
      prices: [{ label: name, amount: stars }],
    });
    return json({ url });
  }
  if (method === "POST" && path === "/me/dm") {
    await svc.setCanDm(uid, body.allowed === true);
    return json({ ok: true });
  }
  if (method === "POST" && path === "/groups") return json({ id: await svc.createGroup(init, body) });

  if (seg[0] !== "groups" || !seg[1]) throw new HttpError(404, "route");
  const gid = seg[1];
  const sub = seg.slice(2).join("/");

  if (method === "GET" && sub === "") return json(await svc.groupState(gid, uid));
  if (method === "PATCH" && sub === "") {
    await svc.updateGroup(gid, uid, body);
    return json(await svc.groupState(gid, uid));
  }
  if (method === "DELETE" && sub === "") {
    await svc.requireMember(gid, uid);
    const target = await svc.chatTarget(gid);
    const st = await svc.groupState(gid, uid);
    const { name } = await svc.deleteGroup(gid, uid);
    if (target) await bot.tryMessage(target.chatId, TEXTS[target.lang].noticeKittyDeleted(me(st), escapeHtml(name))).catch(() => false);
    return json({ ok: true });
  }
  if (method === "POST" && sub === "plus") {
    const plan = body.plan === "forever" ? "forever" : body.plan === "month" ? "month" : null;
    if (!plan) throw new HttpError(400, "plan");
    await svc.requireMember(gid, uid);
    const st = await svc.groupState(gid, uid);
    if (st.plus.forever) throw new HttpError(409, "already");
    const url = await plusInvoice(bot, TEXTS[(await svc.getMe(uid)).lang], gid, st.name, plan, uid);
    return json({ url });
  }
  if (method === "POST" && sub === "labels") {
    await svc.addLabel(gid, uid, body);
    return json(await svc.groupState(gid, uid));
  }
  if (method === "DELETE" && seg[2] === "labels" && seg[3]) {
    await svc.deleteLabel(gid, uid, seg[3]);
    return json(await svc.groupState(gid, uid));
  }
  if (method === "POST" && sub === "receipt") {
    await svc.requireMember(gid, uid);
    if (!(await svc.isPlus(gid))) throw new HttpError(402, "plus");
    const image = typeof body.image === "string" ? body.image : "";
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(image) || image.length > 2_000_000) throw new HttpError(400, "image");
    if (!env.AI) throw new HttpError(501, "no_ai");
    if (!(await svc.takeReceipt(gid))) throw new HttpError(429, "receipts_today");
    return json(await readReceipt(env.AI, image));
  }
  if (method === "POST" && sub === "leave") {
    await svc.leaveGroup(gid, uid);
    return json({ ok: true });
  }
  if (method === "GET" && sub === "activity") return json(await svc.activity(gid, uid));
  if (method === "POST" && sub === "join") {
    await svc.join(init, gid, typeof body.claim === "string" ? body.claim : null);
    return json(await svc.groupState(gid, uid));
  }
  if (method === "POST" && sub === "members") {
    await svc.addPlaceholder(gid, uid, body);
    return json(await svc.groupState(gid, uid));
  }
  if (method === "PATCH" && seg[2] === "members" && seg[3]) {
    await svc.renameMember(gid, uid, seg[3], body);
    return json(await svc.groupState(gid, uid));
  }
  if (method === "POST" && sub === "expenses") {
    const r = await svc.addExpense(gid, uid, body);
    const st = await svc.groupState(gid, uid);
    const e = st.expenses.find((x) => x.id === r.id);
    if (e) {
      // Tag whoever owes a share, so they hear about it without opening the app.
      const handles = await svc.usernames(gid);
      const owers = e.shares.filter((s) => s.member !== e.payer && s.amount > 0);
      await tell(env, bot, svc, st, (t, fmt) => {
        const head = withEmoji(t.noticeExpense(me(st), escapeHtml(e.title), fmt(e.amount), memberName(st, e.payer), e.shares.length), labelEmoji(st, e.category));
        if (!owers.length) return head;
        const list = owers
          .map((s) => {
            const m = st.members.find((x) => x.id === s.member);
            return `${mention(m?.name ?? "?", m?.userId ?? null, handles.get(s.member) ?? null)} ${fmt(s.amount)}`;
          })
          .join(", ");
        return `${head}\n${t.noticeOwes(memberName(st, e.payer), list)}`;
      }, (t) => {
        // Names nobody has claimed yet get a "👋 Sono …" button, so the next notice can tag them.
        const unclaimed = owers.map((s) => st.members.find((x) => x.id === s.member)).filter((m) => m && !m.userId).slice(0, 4);
        return unclaimed.map((m) => [{ text: t.claimButton(m!.name), callback_data: `c:${m!.id}` }]);
      });
    }
    return json({ ...st, createdExpense: r.id });
  }
  if (seg[2] === "expenses" && seg[3]) {
    if (method === "PUT" && !seg[4]) {
      const r = await svc.updateExpense(gid, uid, seg[3], body);
      const st = await svc.groupState(gid, uid);
      if (r.before !== r.amount) await tell(env, bot, svc, st, (t, fmt) => t.noticeEdited(me(st), escapeHtml(r.title), fmt(r.before), fmt(r.amount)));
      return json(st);
    }
    if (method === "DELETE" && !seg[4]) {
      const r = await svc.deleteExpense(gid, uid, seg[3]);
      const st = await svc.groupState(gid, uid);
      await tell(env, bot, svc, st, (t, fmt) => t.noticeDeleted(me(st), escapeHtml(r.title), fmt(r.amount)));
      return json(st);
    }
    if (method === "POST" && seg[4] === "restore") {
      await svc.deleteExpense(gid, uid, seg[3], true);
      return json(await svc.groupState(gid, uid));
    }
    throw new HttpError(404, "route");
  }
  if (method === "DELETE" && seg[2] === "recurring" && seg[3]) {
    await svc.stopRecurring(gid, uid, seg[3]);
    return json(await svc.groupState(gid, uid));
  }
  if (method === "POST" && sub === "payments") {
    const r = await svc.addPayment(gid, uid, body);
    if (r.status === "confirmed") {
      const st = await svc.groupState(gid, uid);
      await tell(env, bot, svc, st, (t, fmt) => t.noticePayment(memberName(st, r.from), memberName(st, r.to), fmt(r.amount)));
      return json(st);
    }
    if (r.notifyUser) {
      const target = await svc.getMe(r.notifyUser).catch(() => null);
      const st = await svc.groupState(gid, uid);
      if (target?.canDm) {
        const lang = target.lang;
        await bot
          .tryMessage(
            r.notifyUser,
            TEXTS[lang].paymentDm(escapeHtml(init.user.first_name), money(body.amount as number, st.currency, lang), escapeHtml(st.name)),
            openKeyboard(env, lang, st.invite),
          )
          .catch(() => false);
      }
      return json(st);
    }
    return json(await svc.groupState(gid, uid));
  }
  if (method === "POST" && seg[2] === "payments" && seg[3] && seg[4] === "cancel") {
    const p = await svc.cancelPayment(gid, uid, seg[3]);
    const st = await svc.groupState(gid, uid);
    await tell(env, bot, svc, st, (t, fmt) => t.noticePaymentCancelled(me(st), memberName(st, p.from), memberName(st, p.to), fmt(p.amount)));
    return json(st);
  }
  if (method === "POST" && seg[2] === "payments" && seg[3] && (seg[4] === "confirm" || seg[4] === "reject")) {
    const p = await svc.resolvePayment(gid, uid, seg[3], seg[4] === "confirm");
    const st = await svc.groupState(gid, uid);
    if (seg[4] === "confirm") await tell(env, bot, svc, st, (t, fmt) => t.noticePayment(memberName(st, p.from), memberName(st, p.to), fmt(p.amount)));
    return json(st);
  }
  if (method === "POST" && sub === "remind") {
    const memberId = String(body.member ?? "");
    await svc.requireMember(gid, uid);
    const target = await svc.memberUser(gid, memberId);
    if (!target) throw new HttpError(404, "member");
    if (!(await svc.canRemind(gid, uid, memberId))) return json({ sent: false, reason: "too_soon" });
    const st = await svc.groupState(gid, uid);
    const debts = st.plan.filter((p) => p.from === memberId);
    if (!debts.length) return json({ sent: false, reason: "nothing_owed" });
    let sent = false;
    if (target.userId && target.canDm) {
      const lang = target.lang;
      const total = debts.reduce((s, p) => s + p.amount, 0);
      const to = debts.map((p) => escapeHtml(st.members.find((m) => m.id === p.to)?.name ?? "?")).join(", ");
      sent = await bot
        .tryMessage(target.userId, TEXTS[lang].remindDm(escapeHtml(init.user.first_name), escapeHtml(st.name), money(total, st.currency, lang), to), openKeyboard(env, lang, st.invite))
        .catch(() => false);
    }
    await svc.logReminder(gid, uid, memberId, sent);
    return json({ sent, reason: sent ? null : "no_dm" });
  }
  if (method === "POST" && sub === "share") {
    const kind = String(body.kind) as ShareKind;
    if (!["invite", "summary", "remind", "expense"].includes(kind)) throw new HttpError(400, "kind");
    const me = await svc.getMe(uid);
    const st = await svc.groupState(gid, uid);
    if (!st.myMemberId) throw new HttpError(403, "not_member");
    const lang = pickLang(typeof body.lang === "string" ? body.lang : me.lang);
    if (body.format === "whatsapp") {
      // Browser users post the news themselves: same words as the bot's, as plain WhatsApp text.
      let html: string;
      try {
        html = kind === "expense" ? expenseNews(st, lang, typeof body.expense === "string" ? body.expense : "") : buildCard(env, st, lang, kind, { member: typeof body.member === "string" ? body.member : undefined, who: init.user.first_name });
      } catch (e) {
        throw new HttpError(400, (e as Error).message);
      }
      return json({ text: `${toWhatsApp(html)}\n\n👉 ${env.APP_URL}/c/${st.invite}` });
    }
    let text: string;
    try {
      text = buildCard(env, st, lang, kind, {
        member: typeof body.member === "string" ? body.member : undefined,
        expense: typeof body.expense === "string" ? body.expense : undefined,
        who: init.user.first_name,
      });
    } catch (e) {
      throw new HttpError(400, (e as Error).message);
    }
    return json({ id: await prepareShare(env, bot, uid, lang, st, text) });
  }
  throw new HttpError(404, "route");
}

/** The news about a new expense, as the bot would post it, with plain names. */
function expenseNews(st: GroupState, lang: ReturnType<typeof pickLang>, id: string): string {
  const e = st.expenses.find((x) => x.id === id);
  if (!e) throw new Error("expense");
  const t = TEXTS[lang];
  const fmt = (c: number) => money(c, st.currency, lang);
  const name = (mid: string) => escapeHtml(st.members.find((m) => m.id === mid)?.name ?? "?");
  const author = st.members.find((m) => m.userId !== null && m.userId === e.createdBy)?.id ?? e.payer;
  const head = withEmoji(t.noticeExpense(name(author), escapeHtml(e.title), fmt(e.amount), name(e.payer), e.shares.length), labelEmoji(st, e.category));
  const owers = e.shares.filter((s) => s.member !== e.payer && s.amount > 0);
  if (!owers.length) return head;
  return `${head}\n${t.noticeOwes(name(e.payer), owers.map((s) => `${name(s.member)} ${fmt(s.amount)}`).join(", "))}`;
}

/** Telegram HTML → WhatsApp: <b> becomes *bold*, <i> becomes _italic_, links keep their text. */
export function toWhatsApp(html: string): string {
  return html
    .replace(/<\/?b>/g, "*")
    .replace(/<\/?i>/g, "_")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

/** The caller, as named in this kitty. */
function me(st: GroupState): string {
  return st.myMemberId ? memberName(st, st.myMemberId) : "?";
}

/** Group news must never break the request that triggered it. */
async function tell(env: Env, bot: Bot, svc: Service, st: GroupState, make: Parameters<typeof notifyGroup>[4], rows?: Parameters<typeof notifyGroup>[5]): Promise<void> {
  await notifyGroup(env, bot, svc, st, make, rows).catch((e) => console.error("notify", e));
}

/** Group news lead with the expense's emoji label instead of the generic one. */
export function withEmoji(text: string, emoji: string | null): string {
  return emoji ? text.replace(/^\p{Extended_Pictographic}\uFE0F?/u, emoji) : text;
}

/** Emoji of a built-in label or of one of the kitty's own. */
export function labelEmoji(st: GroupState, id: string | null): string | null {
  return categoryEmoji(id) ?? st.labels.find((l) => l.id === id)?.emoji ?? null;
}
