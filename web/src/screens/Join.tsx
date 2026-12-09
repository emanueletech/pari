import { useEffect, useState } from "preact/hooks";
import type { GroupState } from "../../../shared/types";
import { api } from "../api";
import { useI18n } from "../i18n";
import { useStore } from "../store";
import { haptic } from "../tg";
import { Avatar, Mascot, Section, useToast } from "../ui";

export function Join({ id }: { id: string }) {
  const { t } = useI18n();
  const toast = useToast();
  const { me, putGroup, replace, refreshList } = useStore();
  const [st, setSt] = useState<GroupState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.group(id).then(setSt).catch(() => toast(t("error")));
  }, [id]);

  const join = async (claim: string | null) => {
    setBusy(true);
    try {
      const s = await api.join(id, claim);
      putGroup(s);
      haptic.success();
      await refreshList();
      replace({ name: "group", id });
    } catch {
      haptic.error();
      toast(t("error"));
      setBusy(false);
    }
  };

  if (!st) return <div class="spinner" />;
  const free = st.members.filter((m) => !m.userId);

  return (
    <div class="screen">
      <div class="center" style={{ marginTop: "18px" }}>
        <Mascot size={84} />
        <h1 style={{ marginTop: "6px" }}>{t("joinTitle", { group: st.name })}</h1>
      </div>
      {free.length > 0 && (
        <Section head={t("whoAreYou")} foot={t("joinHint")}>
          {free.map((m) => (
            <button key={m.id} class="row" disabled={busy} onClick={() => join(m.id)}>
              <Avatar member={m} />
              <div class="grow">
                <div class="title">{m.name}</div>
              </div>
            </button>
          ))}
        </Section>
      )}
      <button class="btn primary block" disabled={busy} onClick={() => join(null)}>
        {t("imNew", { name: me.firstName })}
      </button>
    </div>
  );
}
