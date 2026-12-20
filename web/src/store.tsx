import { insideTelegram } from "./tg";
import { webInviteLink } from "./web";
import type { ComponentChildren } from "preact";
import { createContext } from "preact";
import { useCallback, useContext, useState } from "preact/hooks";
import type { Bootstrap, GroupState, Me } from "../../shared/types";
import { api } from "./api";

export type View =
  | { name: "home" }
  | { name: "create" }
  | { name: "group"; id: string }
  | { name: "join"; id: string }
  | { name: "expense"; id: string; expenseId?: string }
  | { name: "settle"; id: string }
  | { name: "history"; id: string }
  | { name: "settings"; id?: string }
  | { name: "tutorial" }
  | { name: "tip" }
  | { name: "stats" }
  | { name: "plus"; id: string };

export const BOT_USERNAME = (import.meta.env.VITE_BOT_USERNAME as string | undefined) ?? "PariCassaBot";
/** Telegram users invite through the bot; browser users share the web address. */
export const inviteLink = (invite: string) => (insideTelegram ? `https://t.me/${BOT_USERNAME}?startapp=g_${invite}` : webInviteLink(invite));
/** Opens Telegram's group picker; once added, the bot links this kitty to the chosen group. */
// "admin=delete_messages" makes Telegram offer to add the bot as admin with only that right,
// so it can remove the command that started it and keep the group tidy.
/** Adds the bot to any group (as admin, delete messages only); it greets the group with the "create the kitty" card. */
export const addAnyGroupLink = () => `https://t.me/${BOT_USERNAME}?startgroup=new&admin=delete_messages`;
export const addToGroupLink = (invite: string) => `https://t.me/${BOT_USERNAME}?startgroup=g_${invite}&admin=delete_messages`;

interface Store {
  me: Me;
  setMe: (m: Me) => void;
  boot: Bootstrap;
  setBoot: (b: Bootstrap) => void;
  groups: Record<string, GroupState>;
  putGroup: (st: GroupState) => void;
  loadGroup: (id: string) => Promise<GroupState>;
  refreshList: () => Promise<void>;
  stack: View[];
  push: (v: View) => void;
  pop: () => void;
  replace: (v: View) => void;
  reset: (v: View) => void;
  lastAdded: { group: string; expense: string } | null;
  setLastAdded: (v: { group: string; expense: string } | null) => void;
}

const Ctx = createContext<Store>(null as unknown as Store);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ initial, first, children }: { initial: Bootstrap; first: View[]; children: ComponentChildren }) {
  const [boot, setBoot] = useState(initial);
  const [me, setMe] = useState(initial.me);
  const [groups, setGroups] = useState<Record<string, GroupState>>({});
  const [stack, setStack] = useState<View[]>(first);
  const [lastAdded, setLastAdded] = useState<{ group: string; expense: string } | null>(null);

  const putGroup = useCallback((st: GroupState) => setGroups((g) => ({ ...g, [st.id]: st })), []);
  const loadGroup = useCallback(async (id: string) => {
    const st = await api.group(id);
    putGroup(st);
    return st;
  }, []);
  const refreshList = useCallback(async () => {
    const b = await api.bootstrap();
    setBoot((old) => ({ ...old, groups: b.groups }));
  }, []);

  const store: Store = {
    me,
    setMe,
    boot,
    setBoot,
    groups,
    putGroup,
    loadGroup,
    refreshList,
    stack,
    push: (v) => setStack((s) => [...s, v]),
    pop: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)),
    replace: (v) => setStack((s) => [...s.slice(0, -1), v]),
    reset: (v) => setStack([v]),
    lastAdded,
    setLastAdded,
  };
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
