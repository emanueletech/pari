import { PLUS_PERIOD_SECONDS, PLUS_PRICES } from "../../shared/plus";
import type { Bot } from "./telegram";
import type { BotTexts } from "./texts";

/** A Stars invoice for Pari Plus on one kitty, paid by `payer`. */
export function plusInvoice(bot: Bot, t: BotTexts, gid: string, name: string, plan: "month" | "forever", payer: number): Promise<string> {
  return bot.call<string>("createInvoiceLink", {
    title: t.plusTitle,
    description: plan === "month" ? t.plusDescMonth(name) : t.plusDescForever(name),
    payload: `plus:${gid}:${plan}:${payer}`,
    currency: "XTR",
    prices: [{ label: t.plusTitle, amount: PLUS_PRICES[plan] }],
    ...(plan === "month" ? { subscription_period: PLUS_PERIOD_SECONDS } : {}),
  });
}

