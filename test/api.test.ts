import { createHash, createHmac } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import type { Bootstrap, GroupState } from "../shared/types";
import { handleApi } from "../worker/src/api";
import { signInitData } from "../worker/src/auth";
import { handleUpdate, setGreetDelay } from "../worker/src/bot";
import type { Env } from "../worker/src/env";
import worker, { runDaily } from "../worker/src/index";
import { migrate, resetMigrationFlag } from "../worker/src/schema";
import { Service, nextMonthDate, today } from "../worker/src/service";
import { Bot } from "../worker/src/telegram";
import { TEXTS } from "../worker/src/texts";
import { createD1 } from "./d1";

const TOKEN = "123456:TEST-token";
let env: Env;
let svc: Service;
let calls: { method: string; params: Record<string, unknown> }[];
let bot: Bot;
let fxCalls: string[];

beforeEach(async () => {
  resetMigrationFlag();
  const db = createD1();
  await migrate(db);
  env = { DB: db, ASSETS: {} as Fetcher, BOT_TOKEN: TOKEN, APP_URL: "https://pari.test", BOT_USERNAME: "PariCassaBot" };
  fxCalls = [];
  // Exchange rates: 1 USD = 0.9 EUR, any day.
  svc = new Service(db, async (url) => {
    fxCalls.push(url);
    return new Response(JSON.stringify({ rates: { EUR: 0.9 } }));
  });
  calls = [];
  bot = new Bot(TOKEN, async (url, init) => {
    const method = url.split("/").pop()!;
    calls.push({ method, params: JSON.parse(String(init.body)) });
    const result = method === "savePreparedInlineMessage" ? { id: "prep-1", expiration_date: 0 } : method === "createInvoiceLink" ? "https://t.me/$invoice" : true;
    return new Response(JSON.stringify({ ok: true, result }));
  });
});

interface Who {
  id: number;
  name: string;
  chat?: string;
  start?: string;
  dm?: boolean;
  username?: string;
}

async function api<T = any>(who: Who, method: string, path: string, body?: unknown): Promise<{ status: number; data: T }> {
  const params: Record<string, string> = {
    user: JSON.stringify({ id: who.id, first_name: who.name, language_code: "it", allows_write_to_pm: who.dm ?? false, ...(who.username ? { username: who.username } : {}) }),
    auth_date: String(Math.floor(Date.now() / 1000)),
  };
  if (who.chat) {
    params.chat_instance = who.chat;
    params.chat_type = "supergroup";
  }
  if (who.start) params.start_param = who.start;
  const init = await signInitData(params, TOKEN);
  const req = new Request(`https://pari.test/api${path}`, {
    method,
    headers: { authorization: `tma ${init}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const res = await handleApi(req, env, svc, bot);
  return { status: res.status, data: (await res.json()) as T };
}

const marco: Who = { id: 1, name: "Marco", chat: "chat-1", dm: true };
const giulia: Who = { id: 2, name: "Giulia", chat: "chat-1", dm: true };
const luca: Who = { id: 3, name: "Luca", chat: "chat-1" };
const stranger: Who = { id: 9, name: "Eve", chat: "chat-other" };

async function setupGroup() {
  const boot = await api<Bootstrap>(marco, "GET", "/bootstrap");
  expect(boot.data.chatWithoutGroup).toBe(true);
  const created = await api<{ id: string }>(marco, "POST", "/groups", { name: "Casa Monti", currency: "EUR", members: ["Giulia", "Luca"] });
  return created.data.id;
}

describe("API", () => {
  it("rejects requests without valid initData", async () => {
    const res = await handleApi(new Request("https://pari.test/api/bootstrap"), env, svc, bot);
    expect(res.status).toBe(401);
  });

  it("binds the kitty to the chat and lets others claim their placeholder", async () => {
    const gid = await setupGroup();
    const boot = await api<Bootstrap>(giulia, "GET", "/bootstrap");
    expect(boot.data.openGroup).toBe(gid);
    expect(boot.data.needsJoin).toBe(true);

    const preview = await api<GroupState>(giulia, "GET", `/groups/${gid}`);
    expect(preview.data.myMemberId).toBeNull();
    expect(preview.data.expenses).toEqual([]);
    const placeholder = preview.data.members.find((m) => m.name === "Giulia" && !m.userId)!;

    const joined = await api<GroupState>(giulia, "POST", `/groups/${gid}/join`, { claim: placeholder.id });
    expect(joined.data.myMemberId).toBe(placeholder.id);
    expect(joined.data.members).toHaveLength(3);
  });

  it("does not let strangers in without the invite or the chat", async () => {
    const gid = await setupGroup();
    expect((await api(stranger, "POST", `/groups/${gid}/join`, {})).status).toBe(403);
    expect((await api(stranger, "POST", `/groups/${gid}/expenses`, {})).status).toBe(403);
    const st = await api<GroupState>(marco, "GET", `/groups/${gid}`);
    const viaInvite = await api<GroupState>({ ...stranger, start: `g_${st.data.invite}` }, "POST", `/groups/${gid}/join`, {});
    expect(viaInvite.status).toBe(200);
    expect(viaInvite.data.members).toHaveLength(4);
  });

  it("adds expenses, settles smartly and confirms payments", async () => {
    const gid = await setupGroup();
    let st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    const [m, g, l] = st.members.map((x) => x.id);
    await api(giulia, "POST", `/groups/${gid}/join`, { claim: g });

    const parts = [m, g, l].map((id) => ({ member: id, value: 1 }));
    st = (await api<GroupState>(marco, "POST", `/groups/${gid}/expenses`, { title: "Bolletta luce", amount: 8460, payer: m, mode: "equal", parts, date: today() })).data;
    st = (await api<GroupState>(giulia, "POST", `/groups/${gid}/expenses`, { title: "Spesa", amount: 3000, payer: g, mode: "equal", parts, date: today() })).data;

    expect(st.balances[m]).toBe(8460 - 2820 - 1000);
    expect(st.balances[g]).toBe(3000 - 2820 - 1000);
    expect(st.balances[l]).toBe(-2820 - 1000);
    expect(Object.values(st.balances).reduce((a, b) => a + b, 0)).toBe(0);
    expect(st.plan.length).toBeLessThanOrEqual(2);
    expect(st.stats.groupMonth).toBe(11460);
    expect(st.stats.myShareMonth).toBe(3820);

    // Giulia owes nothing; Luca (placeholder) owes. Marco records that Luca paid him: confirmed directly.
    const lucaDebt = st.plan.find((p) => p.from === l)!;
    st = (await api<GroupState>(marco, "POST", `/groups/${gid}/payments`, { from: l, to: lucaDebt.to, amount: lucaDebt.amount })).data;
    expect(st.balances[l]).toBe(-3820 + lucaDebt.amount);

    // Giulia says she paid Marco 100: pending until Marco confirms, and Marco gets a DM.
    st = (await api<GroupState>(giulia, "POST", `/groups/${gid}/payments`, { from: g, to: m, amount: 100 })).data;
    const pending = st.payments.find((p) => p.status === "pending")!;
    expect(calls.some((c) => c.method === "sendMessage" && c.params.chat_id === 1)).toBe(true);
    expect((await api(giulia, "POST", `/groups/${gid}/payments/${pending.id}/confirm`)).status).toBe(403);
    st = (await api<GroupState>(marco, "POST", `/groups/${gid}/payments/${pending.id}/confirm`)).data;
    expect(st.payments.find((p) => p.id === pending.id)?.status).toBe("confirmed");
  });

  it("deletes and restores expenses with history", async () => {
    const gid = await setupGroup();
    let st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    const me = st.myMemberId!;
    const parts = st.members.map((x) => ({ member: x.id, value: 1 }));
    st = (await api<GroupState & { createdExpense: string }>(marco, "POST", `/groups/${gid}/expenses`, { title: "Pizza", amount: 3000, payer: me, mode: "equal", parts })).data;
    const eid = (st as GroupState & { createdExpense: string }).createdExpense;
    st = (await api<GroupState>(marco, "DELETE", `/groups/${gid}/expenses/${eid}`)).data;
    expect(st.balances[me]).toBe(0);
    expect(st.expenses.find((e) => e.id === eid)?.deleted).toBe(true);
    st = (await api<GroupState>(marco, "POST", `/groups/${gid}/expenses/${eid}/restore`)).data;
    expect(st.balances[me]).toBe(2000);
    const act = (await api<{ kind: string }[]>(marco, "GET", `/groups/${gid}/activity`)).data.map((a) => a.kind);
    expect(act).toEqual(expect.arrayContaining(["expense_added", "expense_deleted", "expense_restored", "group_created"]));
  });

  it("validates expense input", async () => {
    const gid = await setupGroup();
    const st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    const me = st.myMemberId!;
    const bad = async (b: object) => (await api(marco, "POST", `/groups/${gid}/expenses`, { title: "X", amount: 100, payer: me, mode: "equal", parts: [{ member: me, value: 1 }], ...b })).status;
    expect(await bad({ amount: -1 })).toBe(400);
    expect(await bad({ amount: 1.5 })).toBe(400);
    expect(await bad({ title: "" })).toBe(400);
    expect(await bad({ payer: "nope" })).toBe(400);
    expect(await bad({ mode: "exact", parts: [{ member: me, value: 50 }] })).toBe(400);
    expect(await bad({})).toBe(200);
  });

  it("creates recurring expenses every month and tells people their share", async () => {
    const gid = await setupGroup();
    let st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    const [m, g, l] = st.members.map((x) => x.id);
    await api(giulia, "POST", `/groups/${gid}/join`, { claim: g });
    const lastMonth = new Date();
    lastMonth.setUTCMonth(lastMonth.getUTCMonth() - 1);
    const date = lastMonth.toISOString().slice(0, 10);
    st = (await api<GroupState>(marco, "POST", `/groups/${gid}/expenses`, {
      title: "Affitto",
      amount: 90000,
      payer: m,
      mode: "equal",
      parts: [m, g, l].map((id) => ({ member: id, value: 1 })),
      date,
      recurring: true,
    })).data;
    expect(st.recurring).toHaveLength(1);
    calls = [];
    const created = await runDaily(env, svc, bot);
    expect(created).toBe(1);
    st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(st.expenses.filter((e) => e.title === "Affitto")).toHaveLength(2);
    expect(st.recurring[0].nextDate > today()).toBe(true);
    const dms = calls.filter((c) => c.method === "sendMessage").map((c) => c.params.chat_id);
    expect(dms.sort()).toEqual([1, 2]); // Luca is a placeholder, nobody to message
    expect(await runDaily(env, svc, bot)).toBe(0);
  });

  it("reminds by DM once and prepares share cards", async () => {
    const gid = await setupGroup();
    let st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    const [m, g, l] = st.members.map((x) => x.id);
    await api(giulia, "POST", `/groups/${gid}/join`, { claim: g });
    st = (await api<GroupState>(marco, "POST", `/groups/${gid}/expenses`, { title: "Cena", amount: 9000, payer: m, mode: "equal", parts: [m, g, l].map((id) => ({ member: id, value: 1 })) })).data;

    const r1 = await api<{ sent: boolean }>(marco, "POST", `/groups/${gid}/remind`, { member: g });
    expect(r1.data.sent).toBe(true);
    const r2 = await api<{ sent: boolean; reason: string }>(marco, "POST", `/groups/${gid}/remind`, { member: g });
    expect(r2.data).toEqual({ sent: false, reason: "too_soon" });
    const r3 = await api<{ sent: boolean; reason: string }>(marco, "POST", `/groups/${gid}/remind`, { member: l });
    expect(r3.data.reason).toBe("no_dm");

    for (const kind of ["summary", "invite"]) {
      const s = await api<{ id: string }>(marco, "POST", `/groups/${gid}/share`, { kind });
      expect(s.data.id).toBe("prep-1");
    }
    const card = calls.filter((c) => c.method === "savePreparedInlineMessage").at(-2)!;
    const text = (card.params.result as { input_message_content: { message_text: string } }).input_message_content.message_text;
    expect(text).toContain("Casa Monti");
    expect(text).toContain("Per essere pari");
  });

  it("stores and validates payment details", async () => {
    await api(marco, "GET", "/bootstrap");
    const ok = await api(marco, "PUT", "/me", { paypal: "https://paypal.me/marcorossi", iban: "it60 x054 2811 1010 0000 0123 456", revolut: "@marco" });
    expect(ok.data).toMatchObject({ paypal: "marcorossi", iban: "IT60X0542811101000000123456", revolut: "marco" });
    expect((await api(marco, "PUT", "/me", { iban: "not an iban" })).status).toBe(400);
  });
});

describe("bot", () => {
  it("answers /start and inline queries", async () => {
    await handleUpdate(env, bot, svc, { message: { chat: { id: 5, type: "private" }, from: { id: 5, first_name: "Ann", language_code: "es" }, text: "/start" } });
    expect(calls[0].method).toBe("sendMessage");
    expect(String(calls[0].params.text)).toContain("Hola");
    await handleUpdate(env, bot, svc, { inline_query: { id: "q", from: { id: 5, first_name: "Ann" }, query: "" } });
    expect(calls.at(-1)!.method).toBe("answerInlineQuery");
  });

  it("sets the menu button in the person's language and points plain text to the app", async () => {
    await handleUpdate(env, bot, svc, { message: { chat: { id: 6, type: "private" }, from: { id: 6, first_name: "Lea", language_code: "de" }, text: "/start" } });
    const menu = calls.find((c) => c.method === "setChatMenuButton")!;
    expect(menu.params).toMatchObject({ chat_id: 6, menu_button: { type: "web_app", text: "Öffnen" } });
    calls.length = 0;
    await handleUpdate(env, bot, svc, { message: { chat: { id: 6, type: "private" }, from: { id: 6, first_name: "Lea", language_code: "de" }, text: "hallo" } });
    expect(calls).toHaveLength(1);
    expect(String(calls[0].params.text)).toContain("Öffnen");
    expect(calls[0].params.reply_markup).toMatchObject({ inline_keyboard: [[{ text: "Öffnen", web_app: { url: "https://pari.test" } }]] });
  });
});

describe("group news", () => {
  const groupMsgs = (chatId: number) => calls.filter((c) => c.method === "sendMessage" && c.params.chat_id === chatId).map((c) => String(c.params.text));

  it("links a kitty from the app (startgroup) and posts expenses, edits, deletions and payments", async () => {
    const gid = await setupGroup();
    let st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(st.chat).toBeNull();
    const [m, g, l] = st.members.map((x) => x.id);
    const parts = [m, g, l].map((id) => ({ member: id, value: 1 }));

    // Not linked yet: nothing goes to any group.
    await api(marco, "POST", `/groups/${gid}/expenses`, { title: "Pane", amount: 300, payer: m, mode: "equal", parts, date: today() });
    expect(calls.filter((c) => c.method === "sendMessage")).toHaveLength(0);

    // A stranger can't link someone else's kitty to their chat.
    await handleUpdate(env, bot, svc, { message: { chat: { id: -500, type: "group", title: "Altro" }, from: { id: 9, first_name: "Eve", language_code: "it" }, text: `/start@PariCassaBot g_${st.invite}` } });
    expect(groupMsgs(-500)[0]).toContain("Non riesco");

    // Marco adds the bot from the app: Telegram sends "/start g_<invite>" in the group.
    await handleUpdate(env, bot, svc, { message: { chat: { id: -100, type: "supergroup", title: "Famiglia" }, from: { id: 1, first_name: "Marco", language_code: "it" }, text: `/start@PariCassaBot g_${st.invite}` } });
    expect(groupMsgs(-100)[0]).toContain("Casa Monti");
    st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(st.chat).toEqual({ title: "Famiglia", notify: true });

    st = (await api<GroupState & { createdExpense: string }>(marco, "POST", `/groups/${gid}/expenses`, { title: "Bolletta <luce>", amount: 9000, payer: m, mode: "equal", parts, date: today() })).data;
    const eid = (st as GroupState & { createdExpense: string }).createdExpense;
    let last = groupMsgs(-100).at(-1)!;
    expect(last).toContain("<b>Marco</b> ha aggiunto <b>Bolletta &lt;luce&gt;</b>");
    expect(last).toContain("90,00");
    expect(last).toContain("diviso tra 3 persone");
    const keyboard = calls.at(-1)!.params.reply_markup as { inline_keyboard: { url: string }[][] };
    expect(keyboard.inline_keyboard[0][0].url).toContain(`startapp=g_${st.invite}`);

    await api(marco, "PUT", `/groups/${gid}/expenses/${eid}`, { title: "Bolletta luce", amount: 9300, payer: m, mode: "equal", parts, date: today() });
    expect(groupMsgs(-100).at(-1)).toContain("→");
    await api(marco, "DELETE", `/groups/${gid}/expenses/${eid}`);
    expect(groupMsgs(-100).at(-1)).toContain("ha eliminato");

    await api(marco, "POST", `/groups/${gid}/payments`, { from: l, to: m, amount: 100 });
    expect(groupMsgs(-100).at(-1)).toContain("<b>Luca</b> ha dato");

    // Notifications can be switched off, and the kitty unlinked.
    st = (await api<GroupState>(marco, "PATCH", `/groups/${gid}`, { notify: false })).data;
    expect(st.chat?.notify).toBe(false);
    const before = groupMsgs(-100).length;
    await api(marco, "POST", `/groups/${gid}/expenses`, { title: "Caffè", amount: 200, payer: m, mode: "equal", parts, date: today() });
    expect(groupMsgs(-100)).toHaveLength(before);
    st = (await api<GroupState>(marco, "PATCH", `/groups/${gid}`, { unlinkChat: true })).data;
    expect(st.chat).toBeNull();
  });

  it("links through the /pari button and forgets the chat when the bot is removed", async () => {
    await handleUpdate(env, bot, svc, { message: { chat: { id: -200, type: "supergroup", title: "Calcetto" }, from: { id: 1, first_name: "Marco", language_code: "it" }, text: "/pari" } });
    const btn = (calls.at(-1)!.params.reply_markup as { inline_keyboard: { url: string }[][] }).inline_keyboard[0][0].url;
    const start = btn.split("startapp=")[1];
    expect(start).toMatch(/^l_/);

    // Opened from that button inside the group: the new kitty is linked to the chat.
    const opener: Who = { ...marco, chat: "chat-calcetto", start };
    const boot = await api<Bootstrap>(opener, "GET", "/bootstrap");
    expect(boot.data.chatWithoutGroup).toBe(true);
    const gid = (await api<{ id: string }>(opener, "POST", "/groups", { name: "Calcetto", members: ["Luca"] })).data.id;
    let st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(st.chat?.title).toBe("Calcetto");

    // The same start parameter used outside a group links nothing.
    const outside: Who = { id: 1, name: "Marco", start };
    const gid2 = (await api<{ id: string }>(outside, "POST", "/groups", { name: "Altro" })).data.id;
    expect((await api<GroupState>(marco, "GET", `/groups/${gid2}`)).data.chat).toBeNull();

    // A group that turns into a supergroup keeps its news.
    await handleUpdate(env, bot, svc, { message: { chat: { id: -200, type: "group" }, migrate_to_chat_id: -100200 } });
    const [m, l] = st.members.map((x) => x.id);
    await api(marco, "POST", `/groups/${gid}/expenses`, { title: "Campo", amount: 6000, payer: m, mode: "equal", parts: [m, l].map((id) => ({ member: id, value: 1 })), date: today() });
    expect(groupMsgs(-100200).at(-1)).toContain("Campo");

    await handleUpdate(env, bot, svc, { my_chat_member: { chat: { id: -100200, type: "supergroup" }, new_chat_member: { status: "kicked" } } });
    st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(st.chat).toBeNull();
  });

  it("stops posting when Telegram says the bot is no longer in the group", async () => {
    const gid = await setupGroup();
    let st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    await handleUpdate(env, bot, svc, { message: { chat: { id: -300, type: "supergroup", title: "X" }, from: { id: 1, first_name: "Marco" }, text: `/start g_${st.invite}` } });
    bot = new Bot(TOKEN, async (url) => {
      const method = url.split("/").pop()!;
      if (method === "sendMessage") return new Response(JSON.stringify({ ok: false, error_code: 403, description: "Forbidden: bot was kicked from the supergroup chat" }));
      return new Response(JSON.stringify({ ok: true, result: true }));
    });
    const [m] = st.members.map((x) => x.id);
    const res = await api(marco, "POST", `/groups/${gid}/expenses`, { title: "Pane", amount: 300, payer: m, mode: "equal", parts: [{ member: m, value: 1 }], date: today() });
    expect(res.status).toBe(200);
    st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(st.chat).toBeNull();
  });
});

describe("group people and payments", () => {
  it("offers the group's known people when creating a kitty from the bot's button", async () => {
    // Telegram answers: 2 admins (one is a bot), 6 members.
    bot = new Bot(TOKEN, async (url, init) => {
      const method = url.split("/").pop()!;
      calls.push({ method, params: JSON.parse(String(init.body)) });
      let result: unknown = true;
      if (method === "getChatAdministrators") result = [{ user: { id: 7, first_name: "Sara", is_bot: false } }, { user: { id: 99, first_name: "PariCassaBot", is_bot: true } }];
      if (method === "getChatMemberCount") result = 6;
      return new Response(JSON.stringify({ ok: true, result }));
    });
    // Luca wrote in the group, so the bot knows him; then Marco asks for /pari.
    await handleUpdate(env, bot, svc, { message: { chat: { id: -400, type: "supergroup", title: "Vacanze" }, from: { id: 3, first_name: "Luca" }, text: "/pari@PariCassaBot" } });
    await handleUpdate(env, bot, svc, { message: { chat: { id: -400, type: "supergroup", title: "Vacanze" }, from: { id: 1, first_name: "Marco", language_code: "it" }, text: "/pari" } });
    const start = ((calls.at(-1)!.params.reply_markup as { inline_keyboard: { url: string }[][] }).inline_keyboard[0][0].url).split("startapp=")[1];
    const opener: Who = { ...marco, chat: "chat-vacanze", start };
    const boot = (await api<Bootstrap>(opener, "GET", "/bootstrap")).data;
    expect(boot.chatWithoutGroup).toBe(true);
    expect(boot.chatTitle).toBe("Vacanze");
    expect(boot.chatSize).toBe(6);
    expect(boot.chatPeople?.map((p) => p.name).sort()).toEqual(["Luca", "Sara"]);

    // Marco keeps Sara, drops Luca, and tries to sneak in someone the bot never saw.
    const gid = (await api<{ id: string }>(opener, "POST", "/groups", { name: "Vacanze", members: ["Pietro"], people: [7, 12345] })).data.id;
    const st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(st.members.map((m) => m.name).sort()).toEqual(["Marco", "Pietro", "Sara"]);
    expect(st.members.find((m) => m.name === "Sara")?.userId).toBe(7);
    expect(st.members.some((m) => m.userId === 12345)).toBe(false);
    // Sara sees the kitty straight away.
    const sara: Who = { id: 7, name: "Sara" };
    expect((await api<Bootstrap>(sara, "GET", "/bootstrap")).data.groups.map((g) => g.id)).toContain(gid);
  });

  it("lets the people involved or the creator cancel a confirmed payment", async () => {
    const gid = await setupGroup();
    let st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    const [m, g, l] = st.members.map((x) => x.id);
    await api(giulia, "POST", `/groups/${gid}/join`, { claim: g });
    await api(luca, "POST", `/groups/${gid}/join`, { claim: l });
    // Luca records he got 250 from Giulia (receiver records it: confirmed).
    st = (await api<GroupState>(luca, "POST", `/groups/${gid}/payments`, { from: g, to: l, amount: 250 })).data;
    const pay = st.payments.find((p) => p.status === "confirmed")!;
    expect(st.balances[l]).toBe(-250);
    // Marco is the creator: he can cancel it even if not involved.
    st = (await api<GroupState>(marco, "POST", `/groups/${gid}/payments/${pay.id}/cancel`)).data;
    expect(st.payments).toHaveLength(0);
    expect(st.balances[l]).toBe(0);
    // The payer can cancel too; a payment can only be cancelled once.
    st = (await api<GroupState>(luca, "POST", `/groups/${gid}/payments`, { from: g, to: l, amount: 100 })).data;
    const pay2 = st.payments[0];
    expect((await api(stranger, "POST", `/groups/${gid}/payments/${pay2.id}/cancel`)).status).toBe(403);
    expect((await api(giulia, "POST", `/groups/${gid}/payments/${pay2.id}/cancel`)).status).toBe(200);
    expect((await api(giulia, "POST", `/groups/${gid}/payments/${pay2.id}/cancel`)).status).toBe(404);
  });
});

describe("Pari Plus and Stars", () => {
  const pay = (from: Who, payload: string, total: number, extra: Record<string, unknown> = {}) =>
    handleUpdate(env, bot, svc, {
      message: {
        message_id: 1,
        chat: { id: from.id, type: "private" },
        from: { id: from.id, first_name: from.name, language_code: "it" },
        successful_payment: { currency: "XTR", total_amount: total, invoice_payload: payload, telegram_payment_charge_id: `ch-${Math.random()}`, ...extra },
      },
    });
  const preCheckout = async (from: Who, payload: string, total: number) => {
    await handleUpdate(env, bot, svc, { pre_checkout_query: { id: "q1", from: { id: from.id, language_code: "it" }, currency: "XTR", total_amount: total, invoice_payload: payload } });
    return calls.filter((c) => c.method === "answerPreCheckoutQuery").at(-1)!.params;
  };

  it("shows the statistics only to the author", async () => {
    await setupGroup();
    expect((await api<{ admin?: boolean }>(marco, "GET", "/bootstrap")).data.admin).toBeUndefined();
    expect((await api(marco, "GET", "/stats")).status).toBe(403);
    env.PLUS_OWNERS = `${marco.id}`;
    expect((await api<{ admin?: boolean }>(marco, "GET", "/bootstrap")).data.admin).toBe(true);
    const s = await api<{ users: number; kitties: number; active1: number }>(marco, "GET", "/stats");
    expect(s.status).toBe(200);
    expect(s.data.kitties).toBe(1);
    expect(s.data.users).toBeGreaterThanOrEqual(1);
    expect(s.data.active1).toBeGreaterThanOrEqual(1);
    env.PLUS_OWNERS = undefined;
  });

  it("gives Pari's author Plus forever on their kitties, and lets anyone buy it for a kitty from the bot", async () => {
    // Marco is the author: opening Pari is enough.
    const gid = await setupGroup();
    expect((await api<GroupState>(marco, "GET", `/groups/${gid}`)).data.plus.active).toBe(false);
    env.PLUS_OWNERS = `${marco.id}`;
    await api(marco, "GET", "/bootstrap");
    const st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(st.plus).toMatchObject({ active: true, forever: true });
    env.PLUS_OWNERS = undefined;

    // A kitty made in the browser: its creator taps "Activate with Telegram" and lands in the bot.
    const w = await web(null, "POST", "/web/start", { name: "Sara", lang: "it" });
    const created = await web<{ id: string }>(w.data.token, "POST", "/groups", { name: "Calcetto", currency: "EUR", members: [] });
    const stranger = { id: 777, name: "Sara" };
    await handleUpdate(env, bot, svc, { message: { message_id: 5, chat: { id: stranger.id, type: "private" }, from: { id: stranger.id, first_name: "Sara", language_code: "it" }, text: `/start plus_${created.data.id}` } });
    const invoices = calls.filter((c) => c.method === "createInvoiceLink").map((c) => c.params);
    expect(invoices.map((p) => p.payload)).toEqual([`plus:${created.data.id}:month:777`, `plus:${created.data.id}:forever:777`]);
    const offer = calls.filter((c) => c.method === "sendMessage" && c.params.chat_id === 777).at(-1)!.params;
    expect(String(offer.text)).toContain("«Calcetto»");
    // Paying doesn't require being in the kitty on Telegram.
    expect((await preCheckout(stranger, `plus:${created.data.id}:forever:777`, 300)).ok).toBe(true);
    await pay(stranger, `plus:${created.data.id}:forever:777`, 300);
    expect((await web<GroupState>(w.data.token, "GET", `/groups/${created.data.id}`)).data.plus.forever).toBe(true);
    // Asking again just says it's already on.
    await handleUpdate(env, bot, svc, { message: { message_id: 6, chat: { id: 777, type: "private" }, from: { id: 777, first_name: "Sara", language_code: "it" }, text: `/start plus_${created.data.id}` } });
    expect(String(calls.at(-1)!.params.text)).toContain("ha già Pari Plus per sempre");
  });

  it("sells Plus per kitty: invoice, check, activation, renewal", async () => {
    const gid = await setupGroup();
    let st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(st.plus.active).toBe(false);
    const [m] = st.members.map((x) => x.id);

    // Plus features are locked until someone pays.
    expect((await api(marco, "POST", `/groups/${gid}/labels`, { emoji: "🍕", name: "Pizza" })).status).toBe(402);
    expect((await api(marco, "POST", `/groups/${gid}/expenses`, { title: "Taxi NY", amount: 2000, payer: m, mode: "equal", parts: [{ member: m, value: 1 }], date: today(), currency: "USD" })).status).toBe(402);
    expect((await api(marco, "POST", `/groups/${gid}/receipt`, { image: "data:image/jpeg;base64,AAAA" })).status).toBe(402);

    const inv = await api<{ url: string }>(marco, "POST", `/groups/${gid}/plus`, { plan: "month" });
    expect(inv.data.url).toBe("https://t.me/$invoice");
    const params = calls.find((c) => c.method === "createInvoiceLink")!.params;
    expect(params).toMatchObject({ currency: "XTR", payload: `plus:${gid}:month:1`, subscription_period: 2592000 });
    expect((params.prices as { amount: number }[])[0].amount).toBe(100);

    // Telegram checks before charging: the invoice's own payer, right price, an existing kitty.
    // (Anyone may give Plus to a kitty, even without being in it on Telegram.)
    expect((await preCheckout(marco, `plus:${gid}:month:1`, 100)).ok).toBe(true);
    expect((await preCheckout(marco, `plus:${gid}:month:1`, 1)).ok).toBe(false);
    expect((await preCheckout(stranger, `plus:${gid}:month:1`, 100)).ok).toBe(false);
    expect((await preCheckout(marco, `plus:nope-nope-x:month:1`, 100)).ok).toBe(false);

    const in30 = Math.floor(Date.now() / 1000) + 30 * 86400;
    await pay(marco, `plus:${gid}:month:1`, 100, { subscription_expiration_date: in30, is_recurring: true, is_first_recurring: true });
    st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(st.plus.active).toBe(true);
    expect(st.plus.forever).toBe(false);
    expect(calls.some((c) => c.method === "sendMessage" && String(c.params.text).includes("Pari Plus è attivo"))).toBe(true);

    // A renewal moves the end date on, quietly.
    const sent = calls.length;
    await pay(marco, `plus:${gid}:month:1`, 100, { subscription_expiration_date: in30 + 30 * 86400, is_recurring: true });
    st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(new Date(st.plus.until!).getTime()).toBeGreaterThan(Date.now() + 50 * 86400000);
    expect(calls.slice(sent).some((c) => c.method === "sendMessage")).toBe(false);

    // Forever wins, and can't be bought twice.
    await pay(marco, `plus:${gid}:forever:1`, 300);
    st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(st.plus.forever).toBe(true);
    expect((await preCheckout(marco, `plus:${gid}:forever:1`, 300)).ok).toBe(false);
    expect((await api(marco, "POST", `/groups/${gid}/plus`, { plan: "month" })).status).toBe(409);
  });

  it("takes tips and gives the supporter badge", async () => {
    const gid = await setupGroup();
    expect((await api(marco, "POST", "/tip", { stars: 7 })).status).toBe(400);
    expect((await api<{ url: string }>(marco, "POST", "/tip", { stars: 100 })).data.url).toBe("https://t.me/$invoice");
    expect((await preCheckout(marco, "tip:1", 100)).ok).toBe(true);
    await pay(marco, "tip:1", 100);
    expect((await api<Bootstrap>(marco, "GET", "/bootstrap")).data.me.supporter).toBe(true);
    const st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(st.members.find((x) => x.isMe)?.supporter).toBe(true);
    // ...and in the group news.
    await handleUpdate(env, bot, svc, { message: { chat: { id: -100, type: "supergroup", title: "Casa" }, from: { id: 1, first_name: "Marco", language_code: "it" }, text: `/start g_${st.invite}` } });
    const [m, g] = st.members.map((x) => x.id);
    await api(marco, "POST", `/groups/${gid}/expenses`, { title: "Pane", amount: 400, payer: m, mode: "equal", parts: [m, g].map((id) => ({ member: id, value: 1 })), date: today() });
    expect(String(calls.filter((c) => c.method === "sendMessage" && c.params.chat_id === -100).at(-1)!.params.text)).toContain("<b>Marco ✨</b> ha aggiunto");
  });

  it("with Plus: own labels, other currencies and receipt photos", async () => {
    const gid = await setupGroup();
    await pay(marco, `plus:${gid}:forever:1`, 300);
    let st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    const [m, g] = st.members.map((x) => x.id);

    expect((await api(marco, "POST", `/groups/${gid}/labels`, { emoji: "pizza", name: "Pizza" })).status).toBe(400);
    st = (await api<GroupState>(marco, "POST", `/groups/${gid}/labels`, { emoji: "🍕", name: "Pizza del venerdì" })).data;
    const label = st.labels[0];
    expect(label).toMatchObject({ emoji: "🍕", name: "Pizza del venerdì" });

    // 20 USD at 0.9 = 18 EUR, split in two; the label is the kitty's own.
    const parts = [m, g].map((id) => ({ member: id, value: 1 }));
    st = (await api<GroupState>(marco, "POST", `/groups/${gid}/expenses`, { title: "Pizza NY", amount: 2000, payer: m, mode: "equal", parts, date: "2026-11-20", currency: "USD", category: label.id })).data;
    const e = st.expenses[0];
    expect(e.amount).toBe(1800);
    expect(e.orig).toEqual({ amount: 2000, currency: "USD", rate: 0.9 });
    expect(e.category).toBe(label.id);
    expect(fxCalls[0]).toContain("2026-11-20?from=USD&to=EUR");
    // Past days are cached.
    await api(marco, "GET", "/fx?from=USD&to=EUR&date=2026-11-20");
    expect(fxCalls).toHaveLength(1);
    expect((await api(marco, "POST", `/groups/${gid}/expenses`, { title: "X", amount: 100, payer: m, mode: "exact", parts: [{ member: m, value: 100 }], date: today(), currency: "USD" })).status).toBe(400);

    // Deleting a label clears it from expenses.
    st = (await api<GroupState>(marco, "DELETE", `/groups/${gid}/labels/${label.id}`)).data;
    expect(st.labels).toHaveLength(0);
    expect(st.expenses[0].category).toBeNull();

    // Receipt photo read by the AI.
    env.AI = { run: async () => ({ answer: 'Sure: {"merchant": "Conad Superstore", "total": "45,20", "currency": "eur", "date": "2026-12-09"}' }) } as unknown as Ai;
    const r = await api<{ title: string; amount: number; currency: string; date: string; category: string }>(marco, "POST", `/groups/${gid}/receipt`, { image: "data:image/jpeg;base64,AAAA" });
    expect(r.data).toEqual({ title: "Conad Superstore", amount: 4520, currency: "EUR", date: "2026-12-09", category: "grocery" });
    env.AI = { run: async () => ({ answer: "I can't read this" }) } as unknown as Ai;
    expect((await api(marco, "POST", `/groups/${gid}/receipt`, { image: "data:image/jpeg;base64,AAAA" })).status).toBe(422);
  });
});

describe("group mentions and tidy commands", () => {
  it("tags who owes a share and removes the command that linked the group", async () => {
    const gid = await setupGroup();
    let st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    const [m, g, l] = st.members.map((x) => x.id);
    await api({ ...giulia, username: "giulia_r" }, "POST", `/groups/${gid}/join`, { claim: g });
    // Luca has an account but no username; the third person is only a name.
    await api(luca, "POST", `/groups/${gid}/join`, { claim: l });
    const pietro = (await api<GroupState>(marco, "POST", `/groups/${gid}/members`, { name: "Pietro" })).data.members.find((x) => x.name === "Pietro")!.id;
    await handleUpdate(env, bot, svc, { message: { message_id: 77, chat: { id: -100, type: "supergroup", title: "Casa" }, from: { id: 1, first_name: "Marco", language_code: "it" }, text: `/start@PariCassaBot g_${st.invite}` } });
    expect(calls.some((c) => c.method === "deleteMessage" && c.params.chat_id === -100 && c.params.message_id === 77)).toBe(true);

    const parts = [m, g, l, pietro].map((id) => ({ member: id, value: 1 }));
    await api(marco, "POST", `/groups/${gid}/expenses`, { title: "Cena", amount: 4000, payer: m, mode: "equal", parts, date: today() });
    const text = String(calls.filter((c) => c.method === "sendMessage" && c.params.chat_id === -100).at(-1)!.params.text);
    expect(text).toContain("👉 Devono a Marco: ");
    expect(text).toContain("@giulia_r 10,00");
    expect(text).toContain(`<a href="tg://user?id=3">Luca</a> 10,00`);
    expect(text).toContain("Pietro 10,00");
    expect(text).not.toContain("Marco 10,00");

    // Pietro is only a name: the notice offers "👋 Sono Pietro", and tapping it ties him to his account.
    const sent = calls.filter((c) => c.method === "sendMessage" && c.params.chat_id === -100).at(-1)!;
    const rows = (sent.params.reply_markup as { inline_keyboard: { text: string; callback_data?: string }[][] }).inline_keyboard;
    expect(rows.map((r) => r[0].text)).toEqual(["Apri Pari", "👋 Sono Pietro"]);
    const tap = async (from: { id: number; first_name: string; username?: string }, data: string, chat = -100) => {
      await handleUpdate(env, bot, svc, { callback_query: { id: "cb", from: { ...from, language_code: "it" }, data, message: { chat: { id: chat } } } });
      return String(calls.filter((c) => c.method === "answerCallbackQuery").at(-1)!.params.text);
    };
    expect(await tap({ id: 3, first_name: "Luca" }, rows[1][0].callback_data!)).toContain("Fai già parte");
    expect(await tap({ id: 8, first_name: "Piero" }, rows[1][0].callback_data!, -999)).toContain("Non riesco");
    expect(await tap({ id: 8, first_name: "Pietro", username: "pietro_b" }, rows[1][0].callback_data!)).toContain("ora sei Pietro nella cassa Casa Monti");
    expect(await tap({ id: 9, first_name: "Eve" }, rows[1][0].callback_data!)).toContain("già collegato");
    await api(marco, "POST", `/groups/${gid}/expenses`, { title: "Pane", amount: 400, payer: m, mode: "equal", parts, date: today() });
    const next = calls.filter((c) => c.method === "sendMessage" && c.params.chat_id === -100).at(-1)!;
    expect(String(next.params.text)).toContain("@pietro_b 1,00");
    expect((next.params.reply_markup as { inline_keyboard: unknown[][] }).inline_keyboard).toHaveLength(1);
  });
});

const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;

describe("supporters list", () => {
  it("asks once, lists only people who said yes, by tier, without amounts", async () => {
    const pay = (id: number, name: string, payload: string, total: number, username?: string) =>
      handleUpdate(env, bot, svc, {
        message: {
          message_id: 1,
          chat: { id, type: "private" },
          from: { id, first_name: name, language_code: "it", ...(username ? { username } : {}) },
          successful_payment: { currency: "XTR", total_amount: total, invoice_payload: payload, telegram_payment_charge_id: `ch-${Math.random()}` },
        },
      });
    const tap = (id: number, data: string) =>
      handleUpdate(env, bot, svc, { callback_query: { id: "cb", from: { id, first_name: "x", language_code: "it" }, data, message: { chat: { id }, message_id: 5 } } });

    await api({ id: 21, name: "Anna", username: "anna_t" }, "GET", "/bootstrap");
    await pay(21, "Anna", "tip:21", 500, "anna_t");
    await pay(21, "Anna", "tip:21", 500, "anna_t");
    const asks = calls.filter((c) => c.method === "sendMessage" && String(c.params.text).includes("pagina dei sostenitori"));
    expect(asks).toHaveLength(1);
    const buttons = (asks[0].params.reply_markup as { inline_keyboard: { text: string; callback_data: string }[][] }).inline_keyboard.map((r) => r[0].callback_data);
    expect(buttons).toEqual(["pub:username", "pub:name", "pub:no"]);
    await tap(21, "pub:username");

    await api({ id: 22, name: "Bruno" }, "GET", "/bootstrap");
    await pay(22, "Bruno", "tip:22", 250);
    await tap(22, "pub:name");
    await api({ id: 23, name: "Carla" }, "GET", "/bootstrap");
    await pay(23, "Carla", "tip:23", 100);
    await tap(23, "pub:name");
    await api({ id: 24, name: "Dario" }, "GET", "/bootstrap");
    await pay(24, "Dario", "tip:24", 500);
    await tap(24, "pub:no");

    const res = await worker.fetch(new Request("https://pari.test/supporters.svg"), env, ctx);
    const svg = await res.text();
    expect(res.headers.get("content-type")).toContain("image/svg+xml");
    expect(svg).toContain("DIAMANTE");
    expect(svg).toContain("@anna_t");
    expect(svg).toContain(">Bruno<");
    expect(svg).not.toContain("Carla");
    expect(svg).not.toContain("Dario");
    expect(svg).toContain("e altri 2 sostenitori · and 2 more");
    const json = await (await worker.fetch(new Request("https://pari.test/supporters.json"), env, ctx)).json();
    // The shared page also names the star tier (the card only counts it); Dario said no.
    expect(json).toEqual({ listed: [{ name: "@anna_t", tier: "diamond" }, { name: "Bruno", tier: "gold" }, { name: "Carla", tier: "star" }], others: 1 });
    // The page is the shared one on emanueletech.com.
    const page = (path: string, al?: string) => worker.fetch(new Request(`https://pari.test${path}`, { headers: al ? { "accept-language": al } : {} }), env, ctx);
    expect((await page("/sostenitori")).headers.get("location")).toBe("https://emanueletech.com/sostenitori");
    expect((await page("/supporters?lang=fr", "it-IT")).headers.get("location")).toBe("https://emanueletech.com/supporters");

    // The choice can be changed from the app.
    const me = (await api<{ listing: string; starsGiven: number }>({ id: 21, name: "Anna" }, "PUT", "/me", { listing: "no" })).data;
    expect(me).toMatchObject({ listing: "no", starsGiven: 1000 });
  });
});

async function web<T = any>(token: string | null, method: string, path: string, body?: unknown, extra: Record<string, string> = {}): Promise<{ status: number; data: T }> {
  const req = new Request(`https://pari.test/api${path}`, {
    method,
    headers: { ...(token ? { authorization: `web ${token}` } : {}), "content-type": "application/json", "cf-connecting-ip": "203.0.113.7", ...extra },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const res = await handleApi(req, env, svc, bot);
  return { status: res.status, data: (await res.json()) as T };
}

describe("Pari from a browser", () => {
  it("lets someone with the link pick their name, then works like a normal member", async () => {
    const gid = await setupGroup();
    const st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    const giuliaSlot = st.members.find((m) => m.name === "Giulia")!.id;

    // Without the invite code nothing leaks.
    expect((await web(null, "GET", `/web/invite/nope-nope`)).status).toBe(404);
    const info = (await web(null, "GET", `/web/invite/${st.invite}`)).data;
    expect(info).toMatchObject({ group: gid, name: "Casa Monti", creator: "Marco" });
    expect(info.members.map((m: { name: string; claimed: boolean }) => [m.name, m.claimed])).toEqual([["Marco", true], ["Giulia", false], ["Luca", false]]);
    // No identity: the rest of the API stays closed.
    expect((await web(null, "GET", "/bootstrap")).status).toBe(401);
    expect((await web("x".repeat(30), "GET", "/bootstrap")).status).toBe(401);

    const started = await web(null, "POST", "/web/start", { invite: st.invite, claim: giuliaSlot, lang: "it" });
    expect(started.status).toBe(200);
    const token = started.data.token as string;
    expect(started.data.group).toBe(gid);
    // Only the hash of the secret is stored.
    const raw = await env.DB.prepare(`SELECT token_hash FROM web_sessions`).all<{ token_hash: string }>();
    expect(raw.results.map((r) => r.token_hash)).not.toContain(token);

    // The same slot can't be taken twice.
    expect((await web(null, "POST", "/web/start", { invite: st.invite, claim: giuliaSlot, lang: "it" })).status).toBe(409);

    const boot = await web<Bootstrap>(token, "GET", "/bootstrap", undefined, { "x-pari-start": `g_${st.invite}` });
    expect(boot.status).toBe(200);
    expect(boot.data.me.firstName).toBe("Giulia");
    expect(boot.data.me.id).toBeLessThan(0);
    expect(boot.data).toMatchObject({ openGroup: gid, needsJoin: false });
    const mine = (await web<GroupState>(token, "GET", `/groups/${gid}`)).data;
    expect(mine.members.find((m) => m.id === mine.myMemberId)!.name).toBe("Giulia");

    // She adds an expense; the Telegram group notice names her without a broken Telegram link.
    await api(marco, "PATCH", `/groups/${gid}`, { notify: true });
    await env.DB.prepare(`UPDATE groups SET tg_chat_id = -100500, notify = 1 WHERE id = ?`).bind(gid).run();
    const parts = mine.members.map((m) => ({ member: m.id, value: 1 }));
    const added = await web(token, "POST", `/groups/${gid}/expenses`, { title: "Pizza", amount: 3000, payer: mine.myMemberId, mode: "equal", parts, date: today() });
    expect(added.status).toBe(200);
    const notice = calls.filter((c) => c.method === "sendMessage" && c.params.chat_id === -100500).map((c) => String(c.params.text)).join("\n");
    expect(notice).toContain("Giulia");
    expect(notice).not.toMatch(/tg:\/\/user\?id=-/);

    // Stars and bot messages are Telegram-only.
    expect((await web(token, "POST", "/tip", { stars: 50 })).data.error).toBe("telegram_only");
    expect((await web(token, "POST", `/groups/${gid}/plus`, { plan: "month" })).data.error).toBe("telegram_only");
    expect((await web(token, "POST", "/me/dm", { allowed: true })).data.error).toBe("telegram_only");
  });

  it("starts without a kitty, creates one, and someone new joins it with their own name", async () => {
    const me = await web(null, "POST", "/web/start", { name: "  Emanuele  ", lang: "it" });
    expect(me.status).toBe(200);
    expect(me.data.group).toBeNull();
    const created = await web<{ id: string }>(me.data.token, "POST", "/groups", { name: "Calcetto", currency: "EUR", members: [] });
    const st = (await web<GroupState>(me.data.token, "GET", `/groups/${created.data.id}`)).data;
    expect(st.members.map((m) => m.name)).toEqual(["Emanuele"]);

    const anna = await web(null, "POST", "/web/start", { invite: st.invite, name: "Anna", lang: "en" });
    const annaState = (await web<GroupState>(anna.data.token, "GET", `/groups/${created.data.id}`)).data;
    expect(annaState.members.map((m) => m.name)).toEqual(["Emanuele", "Anna"]);
    expect(annaState.myMemberId).not.toBeNull();

    // A browser that only knows the group id, not the invite, can't join.
    const eve = await web(null, "POST", "/web/start", { name: "Eve", lang: "it" });
    expect((await web(eve.data.token, "POST", `/groups/${created.data.id}/join`, { claim: null })).status).toBe(403);
    expect((await web(null, "POST", "/web/start", { lang: "it" })).status).toBe(400);
  });

  it("writes the group news as a ready WhatsApp message", async () => {
    const gid = await setupGroup();
    const st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    const luca = st.members.find((m) => m.name === "Luca")!.id;
    const g = await web(null, "POST", "/web/start", { invite: st.invite, claim: st.members.find((m) => m.name === "Giulia")!.id, lang: "it" });
    const mine = (await web<GroupState>(g.data.token, "GET", `/groups/${gid}`)).data;
    const parts = mine.members.map((m) => ({ member: m.id, value: 1 }));
    const added = await web<GroupState & { createdExpense: string }>(g.data.token, "POST", `/groups/${gid}/expenses`, { title: "Sushi & co", amount: 9600, payer: mine.myMemberId, mode: "equal", parts, date: today() });
    const msg = await web<{ text: string }>(g.data.token, "POST", `/groups/${gid}/share`, { kind: "expense", expense: added.data.createdExpense, format: "whatsapp" });
    expect(msg.status).toBe(200);
    expect(msg.data.text).toContain("*Giulia* ha aggiunto *Sushi & co*");
    expect(msg.data.text).toContain("Marco 32,00");
    expect(msg.data.text).toContain("Luca 32,00");
    expect(msg.data.text).not.toMatch(/<|&amp;/);
    expect(msg.data.text.endsWith(`👉 https://pari.test/c/${st.invite}`)).toBe(true);
    // Reminders and summaries come out the same way; nothing is sent through Telegram.
    const before = calls.length;
    const remind = await web<{ text: string }>(g.data.token, "POST", `/groups/${gid}/share`, { kind: "remind", member: luca, format: "whatsapp" });
    expect(remind.data.text).toContain("Luca");
    expect(calls.slice(before).some((c) => c.method === "savePreparedInlineMessage")).toBe(false);
  });

  it("logs in with Telegram on the website and folds a browser-only identity into it", async () => {
    const widget = (user: Record<string, string | number>, token = TOKEN) => {
      const check = Object.keys(user).sort().map((k) => `${k}=${user[k]}`).join("\n");
      const hash = createHmac("sha256", createHash("sha256").update(token).digest()).update(check).digest("hex");
      return { ...user, hash };
    };
    const now = Math.floor(Date.now() / 1000);

    // Sara started in the browser and made a kitty there.
    const sara = await web(null, "POST", "/web/start", { name: "Sara", lang: "it" });
    const kitty = await web<{ id: string }>(sara.data.token, "POST", "/groups", { name: "Calcetto", currency: "EUR", members: [] });

    // Forged or stale data is refused.
    expect((await web(null, "POST", "/web/telegram", { auth: widget({ id: 555, first_name: "Sara", auth_date: now }, "wrong:token"), lang: "it" })).status).toBe(401);
    expect((await web(null, "POST", "/web/telegram", { auth: widget({ id: 555, first_name: "Sara", auth_date: now - 3 * 86400 }), lang: "it" })).status).toBe(401);
    const tampered = { ...widget({ id: 555, first_name: "Sara", auth_date: now }), id: 1 };
    expect((await web(null, "POST", "/web/telegram", { auth: tampered, lang: "it" })).status).toBe(401);

    // Real login from the same browser: the kitty moves to her Telegram account.
    const tg = await web<{ token: string }>(sara.data.token, "POST", "/web/telegram", { auth: widget({ id: 555, first_name: "Sara", username: "sara_r", auth_date: now }), lang: "it" });
    expect(tg.status).toBe(200);
    const boot = await web<Bootstrap>(tg.data.token, "GET", "/bootstrap");
    expect(boot.data.me).toMatchObject({ id: 555, firstName: "Sara", username: "sara_r" });
    expect(boot.data.groups.map((g) => g.name)).toContain("Calcetto");
    // The same kitty in Telegram, with her as the member who created it.
    const saraTg = { id: 555, name: "Sara" };
    const st = (await api<GroupState>(saraTg, "GET", `/groups/${kitty.data.id}`)).data;
    expect(st.members.find((m) => m.id === st.myMemberId)?.name).toBe("Sara");
    // Her old browser secret now signs in as the Telegram account too.
    expect((await web<Bootstrap>(sara.data.token, "GET", "/bootstrap")).data.me.id).toBe(555);
  });

  it("limits sign-ups from one network per day", async () => {
    let last = 0;
    for (let i = 0; i < 31; i++) last = (await web(null, "POST", "/web/start", { name: `P${i}`, lang: "it" })).status;
    expect(last).toBe(429);
  });
});

describe("visual tutorial", () => {
  it("shows the cards in private, pages with buttons, and greets a group once", async () => {
    setGreetDelay(0);
    const start = (text: string) => handleUpdate(env, bot, svc, { message: { message_id: 3, chat: { id: 1, type: "private" }, from: { id: 1, first_name: "Marco", language_code: "de" }, text } });
    await start("/start");
    const photo = calls.find((c) => c.method === "sendPhoto")!.params;
    expect(photo.photo).toBe("https://pari.test/tutorial/de/step1.jpg");
    expect(String(photo.caption)).toContain("1/4 · Die Gruppe");
    expect((photo.reply_markup as { inline_keyboard: { callback_data?: string }[][] }).inline_keyboard[0].map((b) => b.callback_data)).toEqual(["tut:2"]);
    // Only the first /start shows it; /help always does.
    await start("/start");
    expect(calls.filter((c) => c.method === "sendPhoto")).toHaveLength(1);
    await start("/help");
    expect(calls.filter((c) => c.method === "sendPhoto")).toHaveLength(2);

    await handleUpdate(env, bot, svc, { callback_query: { id: "cb", from: { id: 1, first_name: "Marco", language_code: "de" }, data: "tut:4", message: { chat: { id: 1 }, message_id: 9 } } });
    const edit = calls.find((c) => c.method === "editMessageMedia")!.params;
    expect((edit.media as { media: string }).media).toBe("https://pari.test/tutorial/de/step4.jpg");
    const rows = (edit.reply_markup as { inline_keyboard: { text: string; callback_data?: string; url?: string }[][] }).inline_keyboard;
    expect(rows[0].map((b) => b.callback_data)).toEqual(["tut:3"]);
    expect(rows[1][0].url).toBe("https://t.me/PariCassaBot?startgroup=new&admin=delete_messages");

    // Added to a group by hand: one welcome card with the button that links the kitty.
    const added = () =>
      handleUpdate(env, bot, svc, { my_chat_member: { chat: { id: -900, type: "supergroup", title: "Viaggio" }, from: { id: 1, first_name: "Marco", language_code: "it" }, old_chat_member: { status: "left" }, new_chat_member: { status: "member" } } });
    await added();
    const welcome = calls.filter((c) => c.method === "sendPhoto" && c.params.chat_id === -900);
    expect(welcome).toHaveLength(1);
    expect(welcome[0].params.photo).toBe("https://pari.test/tutorial/it/step3.jpg");
    expect(String((welcome[0].params.reply_markup as { inline_keyboard: { url: string }[][] }).inline_keyboard[0][0].url)).toContain("startapp=l_");
    await added();
    expect(calls.filter((c) => c.method === "sendPhoto" && c.params.chat_id === -900)).toHaveLength(1);
  });
});

describe("admin hint", () => {
  it("asks once to be made admin when it can't delete the command", async () => {
    bot = new Bot(TOKEN, async (url, init) => {
      const method = url.split("/").pop()!;
      calls.push({ method, params: JSON.parse(String(init.body)) });
      if (method === "deleteMessage") return new Response(JSON.stringify({ ok: false, error_code: 400, description: "Bad Request: message can't be deleted" }));
      return new Response(JSON.stringify({ ok: true, result: true }));
    });
    const cmd = (id: number) => handleUpdate(env, bot, svc, { message: { message_id: id, chat: { id: -700, type: "supergroup", title: "G" }, from: { id: 1, first_name: "Marco", language_code: "it" }, text: "/pari" } });
    await cmd(10);
    await cmd(11);
    const hints = calls.filter((c) => c.method === "sendMessage" && String(c.params.text).includes("Elimina messaggi"));
    expect(hints).toHaveLength(1);
    const url = (hints[0].params.reply_markup as { inline_keyboard: { url: string }[][] }).inline_keyboard[0][0].url;
    expect(url).toBe("https://t.me/PariCassaBot?startgroup=admin&admin=delete_messages");
    // "/start admin" after promotion: no answer, only tidying.
    const before = calls.filter((c) => c.method === "sendMessage").length;
    await handleUpdate(env, bot, svc, { message: { message_id: 12, chat: { id: -700, type: "supergroup", title: "G" }, from: { id: 1, first_name: "Marco", language_code: "it" }, text: "/start@PariCassaBot admin" } });
    expect(calls.filter((c) => c.method === "sendMessage")).toHaveLength(before);
  });
});

describe("emoji labels", () => {
  it("stores, validates and announces an expense's label", async () => {
    const gid = await setupGroup();
    let st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    const [m, g, l] = st.members.map((x) => x.id);
    const parts = [m, g, l].map((id) => ({ member: id, value: 1 }));
    await handleUpdate(env, bot, svc, { message: { chat: { id: -100, type: "supergroup", title: "Casa" }, from: { id: 1, first_name: "Marco", language_code: "it" }, text: `/start g_${st.invite}` } });

    expect((await api(marco, "POST", `/groups/${gid}/expenses`, { title: "X", amount: 100, payer: m, mode: "equal", parts, date: today(), category: "pizza" })).status).toBe(400);
    st = (await api<GroupState>(marco, "POST", `/groups/${gid}/expenses`, { title: "Spesa Conad", amount: 4500, payer: m, mode: "equal", parts, date: today(), category: "grocery" })).data;
    const e = st.expenses[0];
    expect(e.category).toBe("grocery");
    const sent = calls.filter((c) => c.method === "sendMessage" && c.params.chat_id === -100).at(-1)!;
    expect(String(sent.params.text).startsWith("🛒 <b>Marco</b> ha aggiunto")).toBe(true);

    // Editing can change or clear the label.
    st = (await api<GroupState>(marco, "PUT", `/groups/${gid}/expenses/${e.id}`, { title: "Spesa Conad", amount: 4500, payer: m, mode: "equal", parts, date: today(), category: null })).data;
    expect(st.expenses[0].category).toBeNull();
    // Monthly expenses keep their label when they come back.
    await api(marco, "POST", `/groups/${gid}/expenses`, { title: "Affitto", amount: 90000, payer: m, mode: "equal", parts, date: "2026-01-05", recurring: true, category: "home" });
    await runDaily(env, svc, bot);
    st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(st.expenses.filter((x) => x.title === "Affitto").every((x) => x.category === "home")).toBe(true);
  });
});

describe("delete and leave", () => {
  it("lets the creator delete the kitty and others leave it", async () => {
    const gid = await setupGroup();
    let st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(st.isOwner).toBe(true);
    const [m, g, l] = st.members.map((x) => x.id);
    await api(giulia, "POST", `/groups/${gid}/join`, { claim: g });
    const parts = [m, g, l].map((id) => ({ member: id, value: 1 }));
    await api(giulia, "POST", `/groups/${gid}/expenses`, { title: "Spesa", amount: 3000, payer: g, mode: "equal", parts, date: today() });
    await handleUpdate(env, bot, svc, { message: { chat: { id: -100, type: "supergroup", title: "Casa" }, from: { id: 1, first_name: "Marco", language_code: "it" }, text: `/start g_${st.invite}` } });

    // Giulia can't delete; she can leave, and her expense stays.
    expect((await api(giulia, "DELETE", `/groups/${gid}`)).status).toBe(403);
    expect((await api(giulia, "POST", `/groups/${gid}/leave`)).status).toBe(200);
    expect((await api<Bootstrap>(giulia, "GET", "/bootstrap")).data.groups).toHaveLength(0);
    st = (await api<GroupState>(marco, "GET", `/groups/${gid}`)).data;
    expect(st.members.find((x) => x.id === g)?.userId).toBeNull();
    expect(st.balances[g]).toBe(2000);
    // The creator can't just leave.
    expect((await api(marco, "POST", `/groups/${gid}/leave`)).status).toBe(409);

    expect((await api(marco, "DELETE", `/groups/${gid}`)).status).toBe(200);
    expect((await api(marco, "GET", `/groups/${gid}`)).status).toBe(404);
    expect((await api<Bootstrap>(marco, "GET", "/bootstrap")).data.groups).toHaveLength(0);
    const last = calls.filter((c) => c.method === "sendMessage" && c.params.chat_id === -100).at(-1)!;
    expect(String(last.params.text)).toContain("ha eliminato la cassa");
    for (const table of ["expenses", "shares", "members", "payments", "activity"]) {
      const n = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{ n: number }>();
      expect(n?.n).toBe(0);
    }
  });
});

describe("texts", () => {
  it("fit Telegram's limits", () => {
    for (const t of Object.values(TEXTS)) {
      expect(t.shortDescription.length).toBeLessThanOrEqual(120);
      expect(t.description.length).toBeLessThanOrEqual(512);
      expect(t.cmdPari.length).toBeLessThanOrEqual(256);
    }
  });
});

describe("dates", () => {
  it("clamps to the end of the month", () => {
    expect(nextMonthDate("2026-01-31", 31)).toBe("2026-02-28");
    expect(nextMonthDate("2026-02-28", 31)).toBe("2026-03-31");
    expect(nextMonthDate("2026-12-05", 5)).toBe("2027-01-05");
  });
});
