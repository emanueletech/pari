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

// ---------- Pari on the home screen ----------

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
let installPrompt: InstallPrompt | null = null;
const installListeners = new Set<() => void>();
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e as InstallPrompt;
  installListeners.forEach((f) => f());
});

export function onInstallable(f: () => void): () => void {
  installListeners.add(f);
  return () => installListeners.delete(f);
}

/** Android/desktop Chrome: the browser's own install dialog. */
export function canPromptInstall(): boolean {
  return installPrompt !== null;
}

export async function promptInstall(): Promise<boolean> {
  if (!installPrompt) return false;
  await installPrompt.prompt();
  const { outcome } = await installPrompt.userChoice;
  installPrompt = null;
  return outcome === "accepted";
}

export const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Opened from the home screen icon. */
export const isStandalone = () => matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Reads a token out of a pasted personal link (or the bare secret). */
export function tokenFromText(text: string): string | null {
  const m = text.trim().match(/(?:#k=)?([A-Za-z0-9_-]{20,64})$/);
  return m && (text.includes("#k=") || /^[A-Za-z0-9_-]{20,64}$/.test(text.trim())) ? m[1] : null;
}
