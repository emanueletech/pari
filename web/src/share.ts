import type { GroupState } from "../../shared/types";
import { api } from "./api";
import type { T } from "./i18n";
import { inviteLink } from "./store";
import { canShareMessage, haptic, insideTelegram, openTelegramLink, shareMessage } from "./tg";

/** Shares a Pari card to any chat. Uses Telegram's native share sheet when available. */
export async function shareCard(
  st: GroupState,
  kind: "invite" | "summary" | "remind" | "expense",
  t: T,
  toast: (m: string) => void,
  extra: { member?: string; expense?: string } = {},
): Promise<void> {
  if (canShareMessage()) {
    try {
      const { id } = await api.share(st.id, { kind, ...extra });
      const sent = await shareMessage(id);
      if (sent) {
        haptic.success();
        toast(t("shared"));
      }
      return;
    } catch {
      // fall back to a plain link below
    }
  }
  const url = inviteLink(st.invite);
  if (!insideTelegram) {
    // Browser: the message is fetched first, then a sheet offers WhatsApp, the phone's share menu or copy,
    // so each of those runs straight from a tap (browsers block them after a network wait).
    try {
      const { text } = await api.shareText(st.id, { kind, ...extra });
      openShareSheet(text);
    } catch {
      openShareSheet(`🪙 ${st.name}\n${url}`);
    }
    return;
  }
  openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(`🪙 ${st.name}`)}`);
}

export const whatsAppLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** Shown by <ShareSheet/>, mounted once in the app. */
export function openShareSheet(text: string): void {
  dispatchEvent(new CustomEvent("pari-share", { detail: text }));
}
