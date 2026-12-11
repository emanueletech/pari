// Reads a receipt photo with a Workers AI vision model and returns what the expense form needs.

import { guessCategory } from "../../shared/categories";
import { FX_CURRENCIES } from "../../shared/plus";
import { HttpError } from "./service";

const MODEL = "@cf/moondream/moondream3.1-9B-A2B";

const QUESTION = `This is a photo of a receipt or bill. Answer only with one JSON object, no other text:
{"merchant": shop or company name, "total": the final total paid as a number with a dot for decimals, "currency": ISO 4217 code like EUR, "date": the date as YYYY-MM-DD}
Use null for anything you cannot read. The total is the amount actually paid (TOTALE, TOTAL, IMPORTO, SUMME, À PAYER), not a subtotal or VAT.`;

export interface ReceiptReading {
  title: string | null;
  /** In cents of `currency` */
  amount: number | null;
  currency: string | null;
  date: string | null;
  category: string | null;
}

export async function readReceipt(ai: Ai, image: string): Promise<ReceiptReading> {
  let answer = "";
  try {
    const out = (await ai.run(MODEL as never, { task: "query", image, question: QUESTION, reasoning: false, temperature: 0, max_tokens: 300 } as never)) as { answer?: string };
    answer = out?.answer ?? "";
  } catch (e) {
    console.error("receipt", e);
    throw new HttpError(502, "receipt_ai");
  }
  const reading = parseReading(answer);
  if (!reading.amount && !reading.title) throw new HttpError(422, "receipt_unreadable");
  return reading;
}

/** Pulls the JSON out of the model's answer and checks every field. */
export function parseReading(answer: string): ReceiptReading {
  const m = answer.match(/\{[\s\S]*\}/);
  let raw: Record<string, unknown> = {};
  try {
    raw = m ? (JSON.parse(m[0]) as Record<string, unknown>) : {};
  } catch {
    raw = {};
  }
  const title = typeof raw.merchant === "string" && raw.merchant.trim() ? raw.merchant.trim().slice(0, 60) : null;
  const total = typeof raw.total === "number" ? raw.total : typeof raw.total === "string" ? Number(raw.total.replace(/[^\d.,]/g, "").replace(/,(\d{2})$/, ".$1").replace(/,/g, "")) : NaN;
  const amount = Number.isFinite(total) && total > 0 && total < 1_000_000 ? Math.round(total * 100) : null;
  const cur = typeof raw.currency === "string" ? raw.currency.trim().toUpperCase() : "";
  const currency = (FX_CURRENCIES as readonly string[]).includes(cur) ? cur : null;
  const date = typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) && !Number.isNaN(Date.parse(raw.date)) ? raw.date : null;
  return { title, amount, currency, date, category: title ? guessCategory(title) : null };
}
