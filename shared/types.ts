// API shapes shared by the Worker and the Mini App.
import type { SplitMode } from "./money";

export const LANGS = ["it", "en", "es", "pt", "de", "fr"] as const;
export type Lang = (typeof LANGS)[number];

export function pickLang(code: string | undefined | null): Lang {
  const base = (code ?? "").toLowerCase().slice(0, 2);
  return (LANGS as readonly string[]).includes(base) ? (base as Lang) : "en";
}

export interface Me {
  id: number;
  firstName: string;
  lang: Lang;
  paypal: string | null;
  revolut: string | null;
  iban: string | null;
  canDm: boolean;
  /** Left a tip in Stars */
  supporter: boolean;
  username: string | null;
  /** How they appear on the public supporters list ("no": hidden, null: not asked yet) */
  listing: "username" | "name" | "no" | null;
  /** Stars given in total (tips and Plus) */
  starsGiven: number;
}

export interface GroupSummary {
  id: string;
  name: string;
  currency: string;
  myBalance: number;
  members: number;
}

export interface Member {
  id: string;
  name: string;
  userId: number | null;
  isMe: boolean;
  photo: string | null;
  paypal: string | null;
  revolut: string | null;
  iban: string | null;
  canDm: boolean;
  /** Left a tip in Stars */
  supporter: boolean;
}

export interface ExpenseShare {
  member: string;
  amount: number;
  value: number;
}

export interface Expense {
  id: string;
  title: string;
  amount: number;
  payer: string;
  mode: SplitMode;
  date: string;
  shares: ExpenseShare[];
  recurringId: string | null;
  createdBy: number | null;
  deleted: boolean;
  /** Emoji label id (shared/categories.ts or one of the kitty's own labels), or null */
  category: string | null;
  /** What was really paid, when it was in another currency */
  orig: { amount: number; currency: string; rate: number } | null;
}

export interface Payment {
  id: string;
  from: string;
  to: string;
  amount: number;
  status: "pending" | "confirmed";
  createdAt: string;
}

export interface Recurring {
  id: string;
  title: string;
  amount: number;
  payer: string;
  mode: SplitMode;
  day: number;
  nextDate: string;
  category: string | null;
}

export interface Activity {
  id: string;
  kind: string;
  userName: string | null;
  data: Record<string, unknown>;
  createdAt: string;
}

export interface GroupState {
  id: string;
  name: string;
  currency: string;
  invite: string;
  boundToChat: boolean;
  /** Telegram group where the bot posts this kitty's news (null: not linked) */
  chat: { title: string | null; notify: boolean } | null;
  /** The caller created this kitty (and can delete it) */
  isOwner: boolean;
  /** Pari Plus for this kitty */
  plus: { active: boolean; until: string | null; forever: boolean };
  /** The kitty's own emoji labels (Plus) */
  labels: { id: string; emoji: string; name: string }[];
  members: Member[];
  myMemberId: string | null;
  expenses: Expense[];
  payments: Payment[];
  recurring: Recurring[];
  balances: Record<string, number>;
  plan: { from: string; to: string; amount: number }[];
  naiveCount: number;
  stats: { myShareMonth: number; myPaidMonth: number; groupMonth: number };
}

/** Public view of a kitty for someone who opened its link in a browser and hasn't joined yet. */
export interface WebInvite {
  group: string;
  name: string;
  creator: string | null;
  members: { id: string; name: string; claimed: boolean }[];
}

export interface Bootstrap {
  me: Me;
  /** The author (PLUS_OWNERS): sees the statistics. */
  admin?: boolean;
  groups: GroupSummary[];
  /** Group to open right away (from the chat it was opened in, or an invite) */
  openGroup: string | null;
  /** Mini App was opened from a group/chat that has no cassa yet */
  chatWithoutGroup: boolean;
  /** Opened from an invite to a group the user is not in yet */
  needsJoin: boolean;
  /** Opened from the bot's button in a group with no kitty: people the bot knows there */
  chatPeople?: { userId: number; name: string }[];
  /** How many people the group has, when Telegram says */
  chatSize?: number | null;
  chatTitle?: string | null;
}

export interface ExpenseInput {
  title: string;
  amount: number;
  payer: string;
  mode: SplitMode;
  parts: { member: string; value: number }[];
  date: string;
  recurring?: boolean;
  category?: string | null;
  /** Currency the amount is in, when not the kitty's own */
  currency?: string;
}

/** Usage numbers, only for the author. Web users have negative ids. */
export interface Stats {
  users: number;
  webUsers: number;
  newUsers7: number;
  active1: number;
  active7: number;
  active30: number;
  kitties: number;
  kittiesActive30: number;
  expenses: number;
  tips: number;
  tipStars: number;
  plus: number;
  plusStars: number;
}
