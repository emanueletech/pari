// Thin wrapper around window.Telegram.WebApp with safe fallbacks for a plain browser.

/* eslint-disable @typescript-eslint/no-explicit-any */
type Cb = () => void;

interface BottomButton {
  setParams(p: Record<string, unknown>): void;
  onClick(cb: Cb): void;
  offClick(cb: Cb): void;
  show(): void;
  hide(): void;
  showProgress(leaveActive?: boolean): void;
  hideProgress(): void;
}

interface WebApp {
  initData: string;
  initDataUnsafe: { user?: { first_name?: string; language_code?: string }; start_param?: string };
  platform: string;
  version: string;
  colorScheme: "light" | "dark";
  ready(): void;
  expand(): void;
  isVersionAtLeast(v: string): boolean;
  setHeaderColor?(c: string): void;
  setBackgroundColor?(c: string): void;
  disableVerticalSwipes?(): void;
  requestFullscreen?(): void;
  DeviceOrientation?: { gamma: number; beta: number; start(p: { refresh_rate?: number }): void; stop(): void };
  MainButton: BottomButton;
  BackButton: { show(): void; hide(): void; onClick(cb: Cb): void; offClick(cb: Cb): void };
  HapticFeedback?: {
    impactOccurred(s: "light" | "medium" | "heavy" | "rigid" | "soft"): void;
    notificationOccurred(t: "error" | "success" | "warning"): void;
    selectionChanged(): void;
  };
  showPopup?(p: { title?: string; message: string; buttons?: { id?: string; type?: string; text?: string }[] }, cb?: (id: string) => void): void;
  showConfirm?(msg: string, cb: (ok: boolean) => void): void;
  showAlert?(msg: string, cb?: Cb): void;
  openLink(url: string): void;
  close?(): void;
  openTelegramLink(url: string): void;
  shareMessage?(id: string, cb?: (sent: boolean) => void): void;
  requestWriteAccess?(cb?: (granted: boolean) => void): void;
  openInvoice?(url: string, cb?: (status: "paid" | "cancelled" | "failed" | "pending") => void): void;
  onEvent(e: string, cb: Cb): void;
}

const w = (globalThis as any).Telegram?.WebApp as WebApp | undefined;

export const tg = w;
export const insideTelegram = !!w && !!w.initData;
export const initData = w?.initData ?? "";

export function setupTelegram(): void {
  if (!w) return;
  w.ready();
  w.expand();
  try {
    w.disableVerticalSwipes?.();
    // Fullscreen on phones (Bot API 8.0): the hero reaches the top edge, Telegram's buttons float over it.
    // Telegram Web and desktop have no fullscreen.
    if (insideTelegram && ["ios", "android"].includes(w.platform) && w.isVersionAtLeast("8.0")) w.requestFullscreen?.();
  } catch {
    /* older clients */
  }
}

export const haptic = {
  tap: () => w?.HapticFeedback?.impactOccurred("light"),
  select: () => w?.HapticFeedback?.selectionChanged(),
  success: () => w?.HapticFeedback?.notificationOccurred("success"),
  error: () => w?.HapticFeedback?.notificationOccurred("error"),
};

export function confirm(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (w?.showConfirm && insideTelegram) w.showConfirm(message, resolve);
    else resolve(globalThis.confirm(message));
  });
}

export function alertMsg(message: string): Promise<void> {
  return new Promise((resolve) => {
    if (w?.showAlert && insideTelegram) w.showAlert(message, () => resolve());
    else {
      globalThis.alert(message);
      resolve();
    }
  });
}

export function openLink(url: string): void {
  if (w && insideTelegram) w.openLink(url);
  else globalThis.open(url, "_blank");
}

/** Closes the Mini App and returns to the chat. Returns false outside Telegram. */
export function closeApp(): boolean {
  if (!insideTelegram || !w?.close) return false;
  w.close();
  return true;
}

export function openTelegramLink(url: string): void {
  if (w && insideTelegram) w.openTelegramLink(url);
  else globalThis.open(url, "_blank");
}

/**
 * "Add Pari to a group": Telegram shows its group picker. In the desktop apps (Telegram Desktop and
 * Telegram for macOS) the Mini App window stays on top and hides the picker, so Pari steps aside there.
 */
export function openAddToGroup(url: string): void {
  openTelegramLink(url);
  if (insideTelegram && w && (w.platform === "tdesktop" || w.platform === "macos")) setTimeout(() => w?.close?.(), 350);
}

export function canShareMessage(): boolean {
  return !!w?.shareMessage && insideTelegram && w.isVersionAtLeast("8.0");
}

export function shareMessage(id: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (!canShareMessage()) return resolve(false);
    w!.shareMessage!(id, (sent) => resolve(!!sent));
  });
}

/** Opens a Stars invoice; resolves with Telegram's status ("paid", "cancelled", "failed", "pending"). */
export function openInvoice(url: string): Promise<string> {
  return new Promise((resolve) => {
    if (w?.openInvoice && insideTelegram) w.openInvoice(url, (status) => resolve(status));
    else {
      globalThis.open(url, "_blank");
      resolve("pending");
    }
  });
}

export function requestWriteAccess(): Promise<boolean> {
  return new Promise((resolve) => {
    if (!w?.requestWriteAccess || !insideTelegram) return resolve(false);
    w.requestWriteAccess((granted) => resolve(!!granted));
  });
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

/** Native bottom button inside Telegram; the app renders its own button elsewhere. */
export const hasNativeMainButton = insideTelegram && !!w?.MainButton;
