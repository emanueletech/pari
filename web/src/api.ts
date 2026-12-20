import type { Activity, Bootstrap, GroupState, Me, Stats, WebInvite } from "../../shared/types";
import { initData, insideTelegram } from "./tg";
import { inviteFromPath, webToken } from "./web";

function authHeaders(): Record<string, string> {
  if (insideTelegram) return { authorization: `tma ${initData}` };
  const h: Record<string, string> = { authorization: `web ${webToken() ?? ""}` };
  const invite = inviteFromPath();
  if (invite) h["x-pari-start"] = `g_${invite}`;
  return h;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { ...authHeaders(), ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? "network");
  return data as T;
}

export const api = {
  webInvite: (invite: string) => call<WebInvite>("GET", `/web/invite/${invite}`),
  webTelegram: (b: { auth: Record<string, unknown>; lang: string }) => call<{ token: string }>("POST", "/web/telegram", b),
  webStart: (b: { name?: string; lang: string; invite?: string; claim?: string }) => call<{ token: string; group: string | null }>("POST", "/web/start", b),
  bootstrap: () => call<Bootstrap>("GET", "/bootstrap"),
  updateMe: (b: Partial<Pick<Me, "paypal" | "revolut" | "iban" | "lang" | "listing">>) => call<Me>("PUT", "/me", b),
  setDm: (allowed: boolean) => call("POST", "/me/dm", { allowed }),
  createGroup: (b: { name: string; currency: string; members: string[]; people?: number[] }) => call<{ id: string }>("POST", "/groups", b),
  group: (id: string) => call<GroupState>("GET", `/groups/${id}`),
  updateGroup: (id: string, b: { name?: string; currency?: string; notify?: boolean; unlinkChat?: boolean }) => call<GroupState>("PATCH", `/groups/${id}`, b),
  deleteGroup: (id: string) => call<{ ok: true }>("DELETE", `/groups/${id}`),
  leaveGroup: (id: string) => call<{ ok: true }>("POST", `/groups/${id}/leave`),
  join: (id: string, claim: string | null) => call<GroupState>("POST", `/groups/${id}/join`, { claim }),
  addMember: (id: string, name: string) => call<GroupState>("POST", `/groups/${id}/members`, { name }),
  renameMember: (id: string, member: string, name: string) => call<GroupState>("PATCH", `/groups/${id}/members/${member}`, { name }),
  addExpense: (id: string, b: unknown) => call<GroupState & { createdExpense: string }>("POST", `/groups/${id}/expenses`, b),
  updateExpense: (id: string, eid: string, b: unknown) => call<GroupState>("PUT", `/groups/${id}/expenses/${eid}`, b),
  deleteExpense: (id: string, eid: string) => call<GroupState>("DELETE", `/groups/${id}/expenses/${eid}`),
  restoreExpense: (id: string, eid: string) => call<GroupState>("POST", `/groups/${id}/expenses/${eid}/restore`),
  stopRecurring: (id: string, rid: string) => call<GroupState>("DELETE", `/groups/${id}/recurring/${rid}`),
  addPayment: (id: string, b: { from: string; to: string; amount: number }) => call<GroupState>("POST", `/groups/${id}/payments`, b),
  cancelPayment: (id: string, pid: string) => call<GroupState>("POST", `/groups/${id}/payments/${pid}/cancel`),
  resolvePayment: (id: string, pid: string, accept: boolean) => call<GroupState>("POST", `/groups/${id}/payments/${pid}/${accept ? "confirm" : "reject"}`),
  remind: (id: string, member: string) => call<{ sent: boolean; reason: string | null }>("POST", `/groups/${id}/remind`, { member }),
  share: (id: string, b: { kind: string; member?: string; expense?: string; lang?: string }) => call<{ id: string }>("POST", `/groups/${id}/share`, b),
  shareText: (id: string, b: { kind: string; member?: string; expense?: string; lang?: string }) => call<{ text: string }>("POST", `/groups/${id}/share`, { ...b, format: "whatsapp" }),
  activity: (id: string) => call<Activity[]>("GET", `/groups/${id}/activity`),
  plusInvoice: (id: string, plan: "month" | "forever") => call<{ url: string }>("POST", `/groups/${id}/plus`, { plan }),
  tipInvoice: (stars: number) => call<{ url: string }>("POST", "/tip", { stars }),
  stats: () => call<Stats>("GET", "/stats"),
  addLabel: (id: string, emoji: string, name: string) => call<GroupState>("POST", `/groups/${id}/labels`, { emoji, name }),
  deleteLabel: (id: string, lid: string) => call<GroupState>("DELETE", `/groups/${id}/labels/${lid}`),
  receipt: (id: string, image: string) =>
    call<{ title: string | null; amount: number | null; currency: string | null; date: string | null; category: string | null }>("POST", `/groups/${id}/receipt`, { image }),
  fx: (from: string, to: string, date: string) => call<{ rate: number }>("GET", `/fx?from=${from}&to=${to}&date=${date}`),
};
