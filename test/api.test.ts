import { beforeEach, describe, expect, it } from "vitest";
import type { Bootstrap, GroupState } from "../shared/types";
import { handleApi } from "../worker/src/api";
import { signInitData } from "../worker/src/auth";
import { handleUpdate } from "../worker/src/bot";
import type { Env } from "../worker/src/env";
import { runDaily } from "../worker/src/index";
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

beforeEach(async () => {
  resetMigrationFlag();
  const db = createD1();
  await migrate(db);
  env = { DB: db, ASSETS: {} as Fetcher, BOT_TOKEN: TOKEN, APP_URL: "https://pari.test", BOT_USERNAME: "PariCassaBot" };
  svc = new Service(db);
  calls = [];
  bot = new Bot(TOKEN, async (url, init) => {
    const method = url.split("/").pop()!;
    calls.push({ method, params: JSON.parse(String(init.body)) });
    const result = method === "savePreparedInlineMessage" ? { id: "prep-1", expiration_date: 0 } : true;
    return new Response(JSON.stringify({ ok: true, result }));
  });
});

interface Who {
  id: number;
  name: string;
  chat?: string;
  start?: string;
  dm?: boolean;
}

async function api<T = any>(who: Who, method: string, path: string, body?: unknown): Promise<{ status: number; data: T }> {
  const params: Record<string, string> = {
    user: JSON.stringify({ id: who.id, first_name: who.name, language_code: "it", allows_write_to_pm: who.dm ?? false }),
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
    expect(calls[1].method).toBe("answerInlineQuery");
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
