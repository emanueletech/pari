// Pari from a plain browser (a link shared on WhatsApp, say): the secret that signs this device in,
// and the kitty invite read from the address.

const KEY = "pari.web";
let memory: string | null = null;

export function webToken(): string | null {
  try {
    return localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

export function setWebToken(token: string | null): void {
  memory = token;
  try {
    if (token) localStorage.setItem(KEY, token);
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode: keep it for this visit */
  }
}

/** A personal link (#k=…) signs this browser in as the same person, then leaves the address bar clean. */
export function importTokenFromLink(): void {
  const m = location.hash.match(/^#k=([A-Za-z0-9_-]{20,64})$/);
  if (!m) return;
  setWebToken(m[1]);
  history.replaceState(null, "", location.pathname + location.search);
}

/** /c/<invite> opens that kitty, like Telegram's startapp=g_<invite>. */
export function inviteFromPath(): string | null {
  return location.pathname.match(/^\/c\/([A-Za-z0-9_-]{6,32})\/?$/)?.[1] ?? null;
}

export const webInviteLink = (invite: string) => `${location.origin}/c/${invite}`;
export const personalLink = (token: string) => `${location.origin}/#k=${token}`;
