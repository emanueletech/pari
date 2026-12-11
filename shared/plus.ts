// Pari Plus: paid per kitty in Telegram Stars (XTR). One person pays, the whole kitty gets it.

export const PLUS_PRICES = { month: 100, forever: 300 } as const;
export type PlusPlan = keyof typeof PLUS_PRICES;
/** Stars subscriptions renew every 30 days; Telegram allows no other period. */
export const PLUS_PERIOD_SECONDS = 30 * 24 * 60 * 60;
export const TIP_AMOUNTS = [50, 100, 250, 500] as const;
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
