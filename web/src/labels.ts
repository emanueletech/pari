import { categoryEmoji, isCategory } from "../../shared/categories";
import type { GroupState } from "../../shared/types";
import type { Key, T } from "./i18n";

/** Emoji of a built-in label or of one of the kitty's own. */
export function labelEmoji(st: GroupState, id: string | null | undefined): string | null {
  if (!id) return null;
  return categoryEmoji(id) ?? st.labels.find((l) => l.id === id)?.emoji ?? null;
}

/** Name of a label in the user's language (the kitty's own labels keep the name they were given). */
export function labelName(st: GroupState, id: string, t: T): string {
  return isCategory(id) ? t(`cat_${id}` as Key) : (st.labels.find((l) => l.id === id)?.name ?? "");
}
