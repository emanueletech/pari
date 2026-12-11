// Telegram Mini App initData validation (HMAC-SHA256, per Telegram docs).

export interface TgUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
  allows_write_to_pm?: boolean;
}

export interface InitData {
  user: TgUser;
  chatInstance: string | null;
  chatType: string | null;
  startParam: string | null;
  authDate: number;
}

const enc = new TextEncoder();

async function hmac(key: ArrayBuffer | Uint8Array, data: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", k, enc.encode(data));
}

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/** Signs a data-check-string the way Telegram does. Used by tests and local tools. */
export async function signInitData(params: Record<string, string>, botToken: string): Promise<string> {
  const dataCheck = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("\n");
  const secret = await hmac(enc.encode("WebAppData"), botToken);
  const hash = toHex(await hmac(secret, dataCheck));
  const usp = new URLSearchParams(params);
  usp.set("hash", hash);
  return usp.toString();
}

export async function validateInitData(
  raw: string,
  botToken: string,
  maxAgeSeconds = 7 * 24 * 3600,
  now = Math.floor(Date.now() / 1000),
): Promise<InitData | null> {
  if (!raw || !botToken) return null;
  const params = new URLSearchParams(raw);
  const hash = params.get("hash");
  if (!hash) return null;
  const entries: string[] = [];
  for (const [k, v] of params) {
    if (k === "hash") continue;
    entries.push(`${k}=${v}`);
  }
  entries.sort();
  const secret = await hmac(enc.encode("WebAppData"), botToken);
  const expected = toHex(await hmac(secret, entries.join("\n")));
  if (!safeEqual(expected, hash)) return null;

  const authDate = Number(params.get("auth_date") ?? 0);
  if (!authDate || now - authDate > maxAgeSeconds) return null;

  let user: TgUser;
  try {
    user = JSON.parse(params.get("user") ?? "");
  } catch {
    return null;
  }
  if (!user || typeof user.id !== "number") return null;

  return {
    user,
    chatInstance: params.get("chat_instance"),
    chatType: params.get("chat_type"),
    startParam: params.get("start_param"),
    authDate,
  };
}

/** Secret token for the bot webhook, derived from the bot token so no extra secret is needed. */
export async function webhookSecret(botToken: string): Promise<string> {
  return toHex(await hmac(enc.encode("pari-webhook"), botToken)).slice(0, 48);
}

export function randomId(bytes = 9): string {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** SHA-256 in hex: web sessions store only this, never the secret itself. */
export async function sha256(text: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}

/** Web users are not Telegram accounts: they get negative ids so the two can never collide. */
export function isWebUser(userId: number | null | undefined): boolean {
  return typeof userId === "number" && userId < 0;
}
