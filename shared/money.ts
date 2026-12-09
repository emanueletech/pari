// Money helpers shared by the Worker and the Mini App.
// All amounts are integers in minor units (cents). Never use floats for money.

export type SplitMode = "equal" | "shares" | "exact";

export interface SplitInput {
  /** Member id */
  member: string;
  /** equal: ignored (presence means included); shares: weight; exact: cents */
  value: number;
}

export interface Share {
  member: string;
  amount: number;
}

export class SplitError extends Error {}

/**
 * Splits `total` cents among participants.
 * Rounding leftovers are handed out one cent at a time in the given order,
 * so the parts always add up exactly to the total.
 */
export function splitAmount(total: number, mode: SplitMode, parts: SplitInput[]): Share[] {
  if (!Number.isInteger(total) || total <= 0) throw new SplitError("amount");
  if (parts.length === 0) throw new SplitError("participants");
  const seen = new Set<string>();
  for (const p of parts) {
    if (seen.has(p.member)) throw new SplitError("duplicate");
    seen.add(p.member);
  }

  if (mode === "exact") {
    for (const p of parts) {
      if (!Number.isInteger(p.value) || p.value < 0) throw new SplitError("exact");
    }
    const sum = parts.reduce((s, p) => s + p.value, 0);
    if (sum !== total) throw new SplitError("exact_sum");
    return parts.filter((p) => p.value > 0).map((p) => ({ member: p.member, amount: p.value }));
  }

  const weights = parts.map((p) => (mode === "equal" ? 1 : p.value));
  if (weights.some((w) => !Number.isFinite(w) || w < 0)) throw new SplitError("shares");
  const weightSum = weights.reduce((s, w) => s + w, 0);
  if (weightSum <= 0) throw new SplitError("shares");

  const raw = weights.map((w) => (total * w) / weightSum);
  const floors = raw.map((r) => Math.floor(r));
  let leftover = total - floors.reduce((s, f) => s + f, 0);
  // Give leftover cents to the largest fractional parts first; ties keep input order.
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (leftover <= 0) break;
    if (weights[i] > 0) {
      floors[i] += 1;
      leftover -= 1;
    }
  }
  return parts
    .map((p, i) => ({ member: p.member, amount: floors[i] }))
    .filter((s) => s.amount > 0);
}

export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

/**
 * Net balance per member: positive = the group owes them, negative = they owe.
 */
export function computeBalances(
  members: string[],
  expenses: { payer: string; shares: Share[] }[],
  payments: { from: string; to: string; amount: number }[],
): Map<string, number> {
  const bal = new Map<string, number>(members.map((m) => [m, 0]));
  const add = (m: string, v: number) => bal.set(m, (bal.get(m) ?? 0) + v);
  for (const e of expenses) {
    const total = e.shares.reduce((s, x) => s + x.amount, 0);
    add(e.payer, total);
    for (const s of e.shares) add(s.member, -s.amount);
  }
  for (const p of payments) {
    add(p.from, p.amount);
    add(p.to, -p.amount);
  }
  return bal;
}

/**
 * Smart settle: turns balances into a short list of transfers.
 * Greedy largest-debtor-pays-largest-creditor; at most n-1 transfers,
 * and exact matches are paired first so they become a single transfer.
 */
export function settle(balances: Map<string, number>): Transfer[] {
  const debtors: { m: string; v: number }[] = [];
  const creditors: { m: string; v: number }[] = [];
  for (const [m, v] of balances) {
    if (v < 0) debtors.push({ m, v: -v });
    else if (v > 0) creditors.push({ m, v });
  }
  const out: Transfer[] = [];

  // Pair identical amounts first: one transfer settles two people at once.
  for (const d of debtors) {
    const c = creditors.find((c) => c.v === d.v && c.v > 0);
    if (c && d.v > 0) {
      out.push({ from: d.m, to: c.m, amount: d.v });
      c.v = 0;
      d.v = 0;
    }
  }

  const byDesc = (a: { v: number; m: string }, b: { v: number; m: string }) =>
    b.v - a.v || a.m.localeCompare(b.m);
  for (;;) {
    const ds = debtors.filter((d) => d.v > 0).sort(byDesc);
    const cs = creditors.filter((c) => c.v > 0).sort(byDesc);
    if (ds.length === 0 || cs.length === 0) break;
    const d = ds[0];
    const c = cs[0];
    const amount = Math.min(d.v, c.v);
    out.push({ from: d.m, to: c.m, amount });
    d.v -= amount;
    c.v -= amount;
  }
  return out;
}

/** Number of transfers needed if everyone simply paid back each expense's payer. */
export function naiveTransferCount(expenses: { payer: string; shares: Share[] }[]): number {
  const pairs = new Set<string>();
  for (const e of expenses) {
    for (const s of e.shares) if (s.member !== e.payer && s.amount > 0) pairs.add(`${s.member}>${e.payer}`);
  }
  return pairs.size;
}

/** Parses user input like "12", "12,5", "12.50", "1.234,56" into cents. Returns null if invalid. */
export function parseAmount(input: string): number | null {
  let s = input.trim().replace(/\s|€|\$|£/g, "");
  if (!s) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > -1 && lastDot > -1) {
    // The last separator is the decimal one.
    if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (lastComma > -1) {
    s = s.replace(",", ".");
  }
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const [int, dec = ""] = s.split(".");
  const cents = Number(int) * 100 + Number((dec + "00").slice(0, 2));
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 100_000_000_00) return null;
  return cents;
}

export const CURRENCIES = ["EUR", "USD", "GBP", "CHF", "BRL", "MXN", "ARS", "PLN"] as const;

export function formatMoney(cents: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}
