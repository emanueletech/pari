import type { Lang } from "./types";

// Pari Plus: paid per kitty in Telegram Stars (XTR). One person pays, the whole kitty gets it.

export const PLUS_PRICES = { month: 100, forever: 300 } as const;
export type PlusPlan = keyof typeof PLUS_PRICES;
/** Stars subscriptions renew every 30 days; Telegram allows no other period. */
export const PLUS_PERIOD_SECONDS = 30 * 24 * 60 * 60;
export const TIP_AMOUNTS = [50, 100, 250, 500] as const;
/**
 * Names of the tip amounts, in one place: the cards in the Mini App and the title of the invoice
 * ("Buy *Coffee and a croissant* on Pari"). Telegram allows up to 32 characters.
 */
export const TIP_NAMES: Record<Lang, Record<(typeof TIP_AMOUNTS)[number], string>> = {
  it: { 50: "Un caffè", 100: "Caffè e cornetto", 250: "Colazione al bar", 500: "Pieno di energia" },
  en: { 50: "A coffee", 100: "Coffee and a croissant", 250: "Breakfast at the café", 500: "Full of energy" },
  es: { 50: "Un café", 100: "Café y cruasán", 250: "Desayuno en el bar", 500: "Lleno de energía" },
  pt: { 50: "Um café", 100: "Café e croissant", 250: "Café da manhã", 500: "Cheio de energia" },
  de: { 50: "Ein Kaffee", 100: "Kaffee und Croissant", 250: "Frühstück im Café", 500: "Volle Energie" },
  fr: { 50: "Un café", 100: "Café et croissant", 250: "Petit-déj au café", 500: "Plein d'énergie" },
};
/** Far-future end date for a kitty bought "forever". */
export const PLUS_FOREVER = "9999-12-31T00:00:00Z";
/** Receipt photos a kitty can read per day. */
export const RECEIPTS_PER_DAY = 40;
export const MAX_LABELS = 20;

// Currencies the European Central Bank publishes daily rates for (used for expenses abroad).
export const FX_CURRENCIES = [
  "EUR", "USD", "GBP", "CHF", "JPY", "CAD", "AUD", "NZD", "SEK", "NOK", "DKK", "PLN", "CZK", "HUF", "RON", "BGN",
  "ISK", "TRY", "BRL", "MXN", "CNY", "HKD", "SGD", "KRW", "INR", "IDR", "MYR", "PHP", "THB", "ILS", "ZAR",
] as const;
