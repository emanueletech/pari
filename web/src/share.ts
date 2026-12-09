import type { GroupState } from "../../shared/types";
import { api } from "./api";
import type { T } from "./i18n";
import { inviteLink } from "./store";
import { canShareMessage, haptic, openTelegramLink, shareMessage } from "./tg";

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
  openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(`🪙 ${st.name}`)}`);
}
