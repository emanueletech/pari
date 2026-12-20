import type { IconName } from "../icons";
import { useEffect, useState } from "preact/hooks";
import type { Activity } from "../../../shared/types";
import { api } from "../api";
import { money, relTime } from "../format";
import { useI18n, type Key } from "../i18n";
import { useStore } from "../store";
import { haptic } from "../tg";
import { Icon, Section, useToast } from "../ui";

const ICONS: Record<string, IconName> = {
  expense_added: "plus",
  expense_deleted: "trash",
  expense_restored: "history",
  expense_edited: "gear",
  payment_added: "wallet",
  payment_confirmed: "check",
  payment_rejected: "trash",
  payment_cancelled: "trash",
  member_joined: "users",
  member_claimed: "users",
  member_added: "users",
  group_created: "sparkle",
  group_renamed: "gear",
  recurring_run: "repeat",
  recurring_stopped: "repeat",
  reminder: "bell",
};

export function History({ id }: { id: string }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { groups, putGroup } = useStore();
  const st = groups[id];
  const [items, setItems] = useState<Activity[] | null>(null);

  const load = () => api.activity(id).then(setItems).catch(() => toast(t("error")));
  useEffect(() => {
    load();
  }, [id]);

  if (!items || !st) return <div class="spinner" />;
  const fmt = (c: unknown) => money(Number(c) || 0, st.currency, locale);
  const memberName = (mid: unknown) => st.members.find((m) => m.id === mid)?.name ?? "?";
  const deleted = new Set(st.expenses.filter((e) => e.deleted).map((e) => e.id));

  const restore = async (eid: string) => {
    putGroup(await api.restoreExpense(id, eid));
    haptic.success();
    load();
  };

  return (
    <div class="screen">
      <h1>{t("historyTitle")}</h1>
      {items.length === 0 ? (
        <div class="section empty">
          <p>{t("emptyHistory")}</p>
        </div>
      ) : (
        <Section>
          {items.map((a) => {
            const key = `act_${a.kind}` as Key;
            const d = a.data as Record<string, unknown>;
            const text = t(key, {
              who: a.userName ?? t("someone"),
              title: String(d.title ?? ""),
              amount: fmt(d.amount),
              name: String(d.name ?? memberName(d.member)),
            });
            const canRestore = a.kind === "expense_deleted" && deleted.has(String(d.expense));
            return (
              <div class="row" key={a.id}>
                <div class="avatar sm" style={{ background: "var(--accent-soft)", color: "var(--accent-ink)" }}>
                  <Icon name={ICONS[a.kind] ?? "history"} size={15} />
                </div>
                <div class="grow">
                  <div class="title" style={{ whiteSpace: "normal" }}>
                    {text}
                  </div>
                  <div class="sub">{relTime(a.createdAt, locale)}</div>
                </div>
                {canRestore && (
                  <button class="btn tint sm" onClick={() => restore(String(d.expense))}>
                    {t("restore")}
                  </button>
                )}
              </div>
            );
          })}
        </Section>
      )}
    </div>
  );
}
