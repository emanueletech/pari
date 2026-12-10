import { formatMoney } from "../../shared/money";

export const money = (cents: number, currency: string, locale: string) => formatMoney(cents, currency, locale);

/** Amount as plain decimal for inputs and payment links: 1234 -> "12.34" */
export const decimal = (cents: number) => (cents / 100).toFixed(2);

/**
 * Revolut.me link with amount and currency already filled in (amount in minor units, as Revolut
 * expects: 1234 = 12.34). Revolut doesn't document these parameters; if ignored, the payer types it.
 */
export const revolutLink = (tag: string, cents: number, currency: string, note: string) =>
  `https://revolut.me/${encodeURIComponent(tag)}?currency=${currency}&amount=${cents}&note=${encodeURIComponent(`Pari · ${note}`.slice(0, 60))}`;

/** Amount for an editable input in the user's locale: 1234 -> "12,34" (it) */
export function inputAmount(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }).format(cents / 100);
}

export function shortDate(iso: string, locale: string): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(d);
}

export function monthLabel(iso: string, locale: string): string {
  const d = new Date(`${iso.slice(0, 7)}-15T12:00:00Z`);
  const s = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function relTime(sqlDate: string, locale: string): string {
  const d = new Date(`${sqlDate.replace(" ", "T")}Z`);
  const diff = (d.getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(Math.round(diff), "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(d);
}

export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const s = (parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[parts.length - 1][0] : (parts[0]?.[1] ?? ""));
  return s.toUpperCase();
}

const HUES = [158, 210, 265, 330, 25, 45, 190, 290];
export function hueFor(id: string): number {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length];
}
