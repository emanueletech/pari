import { TINT } from "../icons";
import { useEffect, useState } from "preact/hooks";
import type { Expense, GroupState, Payment } from "../../../shared/types";
import { api } from "../api";
import { money, monthLabel, shortDate } from "../format";
import { useI18n } from "../i18n";
import { labelEmoji, labelName } from "../labels";
import { shareCard } from "../share";
import { addToGroupLink, useStore } from "../store";
import { confirm, copyText, haptic, insideTelegram, openAddToGroup, requestWriteAccess } from "../tg";
import { WhatsAppButton } from "../ShareSheet";
import { Avatar, Icon, MainAction, Mascot, Section, useToast } from "../ui";

const todayMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export function Group({ id }: { id: string }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { groups, loadGroup, putGroup, push, replace, me, setMe, lastAdded, setLastAdded } = useStore();
  const st = groups[id];
  const [dmDismissed, setDmDismissed] = useState(false);
  const [filter, setFilter] = useState<string | null>(null);

  useEffect(() => {
    loadGroup(id).catch(() => toast(t("error")));
  }, [id]);

  useEffect(() => {
    // Opened a kitty we are not part of yet.
    if (st && !st.myMemberId) replace({ name: "join", id });
  }, [st?.myMemberId]);

  // In a browser the news is posted by hand: have the WhatsApp message ready before the tap.
  const newsFor = lastAdded?.group === id ? lastAdded.expense : null;
  const [newsText, setNewsText] = useState<string | null>(null);
  useEffect(() => {
    setNewsText(null);
    if (insideTelegram || !newsFor || !st || st.chat?.notify) return;
    api.shareText(id, { kind: "expense", expense: newsFor }).then((r) => setNewsText(r.text), () => undefined);
  }, [newsFor, !!st]);

  if (!st || !st.myMemberId) return <div class="spinner" />;

  const fmt = (c: number) => money(c, st.currency, locale);
  const mine = st.myMemberId;
  const bal = st.balances[mine] ?? 0;
  const nameOf = (mid: string) => st.members.find((m) => m.id === mid)?.name ?? "?";
  const live = st.expenses.filter((e) => !e.deleted);
  const incoming = st.payments.filter((p) => p.status === "pending" && p.to === mine);
  const joinedCount = st.members.filter((m) => m.userId).length;
  const lastAddedHere = lastAdded?.group === id ? live.find((e) => e.id === lastAdded.expense) : undefined;

  // Expenses and confirmed payments in one timeline, newest first, so a balance never comes from nowhere.
  type Item = { kind: "expense"; date: string; e: Expense } | { kind: "payment"; date: string; p: Payment };
  // This month's spending by emoji label, biggest first.
  const thisMonth = todayMonth();
  const byCategory = new Map<string, number>();
  for (const e of live) if (e.category && e.date.startsWith(thisMonth)) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
  const catTotals = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
  const activeFilter = filter && live.some((e) => e.category === filter) ? filter : null;

  const items: Item[] = [
    ...live.filter((e) => !activeFilter || e.category === activeFilter).map((e) => ({ kind: "expense" as const, date: e.date, e })),
    ...(activeFilter ? [] : st.payments.filter((p) => p.status === "confirmed").map((p) => ({ kind: "payment" as const, date: p.createdAt.slice(0, 10), p }))),
  ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const byMonth = new Map<string, Item[]>();
  for (const it of items) {
    const k = it.date.slice(0, 7);
    byMonth.set(k, [...(byMonth.get(k) ?? []), it]);
  }

  const cancelPayment = async (p: Payment) => {
    const q = t("cancelPayment", { amount: fmt(p.amount), from: nameOf(p.from), to: nameOf(p.to) });
    if (!(await confirm(q))) return;
    try {
      putGroup(await api.cancelPayment(id, p.id));
      haptic.success();
      toast(t("paymentCancelled"));
    } catch {
      haptic.error();
      toast(t("error"));
    }
  };

  const resolve = async (pid: string, accept: boolean) => {
    haptic.tap();
    try {
      putGroup(await api.resolvePayment(id, pid, accept));
      if (accept) haptic.success();
    } catch {
      toast(t("error"));
    }
  };

  const allowDm = async () => {
    const ok = await requestWriteAccess();
    if (ok) {
      await api.setDm(true).catch(() => {});
      setMe({ ...me, canDm: true });
      haptic.success();
    }
    setDmDismissed(true);
  };

  const stopRecurring = async (rid: string, title: string) => {
    if (!(await confirm(t("stopConfirm", { title })))) return;
    putGroup(await api.stopRecurring(id, rid));
  };

  return (
    <div class="screen">
      <div class="topbar">
        <div class="grow">
          <h2>{st.name}</h2>
        </div>
        {insideTelegram && (
          <button class="icon-btn" aria-label={t("tutorialOpen")} onClick={() => push({ name: "tutorial" })}>
            <Icon name="help" />
          </button>
        )}
        <button class="icon-btn" aria-label={t("history")} onClick={() => push({ name: "history", id })}>
          <Icon name="history" />
        </button>
        <button class="icon-btn" aria-label={t("settings")} onClick={() => push({ name: "settings", id })}>
          <Icon name="gear" />
        </button>
      </div>

      <div class="cols">
      <div class="col-a">
      <div class="section">
        <div class="hero">
          <div class="label">{bal > 0 ? t("youAreOwed") : bal < 0 ? t("youOwe") : t("yourBalance")}</div>
          <div class={`big ${bal > 0 ? "pos" : bal < 0 ? "neg" : ""}`}>{bal === 0 ? t("allEven") : fmt(Math.abs(bal))}</div>
          <div class="stack" style={{ justifyContent: "center", marginTop: "10px" }}>
            {st.members.slice(0, 8).map((m) => (
              <Avatar key={m.id} member={m} size="sm" />
            ))}
          </div>
          <div class="btns">
            <button class="btn tint" onClick={() => (haptic.tap(), push({ name: "settle", id }))}>
              <Icon name="check" /> {t("settleUp")}
            </button>
            <button class="btn soft" onClick={() => shareCard(st, "summary", t, toast)}>
              <Icon name="share" /> {t("share")}
            </button>
          </div>
        </div>
        {st.stats.myShareMonth + st.stats.myPaidMonth > 0 && (
          <div class="realspend">
            <span class="sq" style={{ background: TINT.green }}>
              <Icon name="wallet" size={18} />
            </span>
            <div class="grow" style={{ flex: 1 }}>
              <div class="k">{t("myShareMonth")}</div>
              <div style={{ fontSize: "13px", color: "var(--hint)" }}>
                {t("myShareDetail", { paid: fmt(st.stats.myPaidMonth), share: fmt(st.stats.myShareMonth) })}
              </div>
            </div>
            <div class="amount">{fmt(st.stats.myShareMonth)}</div>
          </div>
        )}
      </div>

      {incoming.map((p) => (
        <div class="section" key={p.id}>
          <div class="banner">
            <div class="ico">
              <Icon name="bell" />
            </div>
            <div style={{ flex: 1 }}>
              <b>{t("pendingForYou", { name: nameOf(p.from), amount: fmt(p.amount) })}</b>
              <div class="btns" style={{ marginTop: "8px" }}>
                <button class="btn primary sm" onClick={() => resolve(p.id, true)}>
                  {t("received")}
                </button>
                <button class="btn soft sm" onClick={() => resolve(p.id, false)}>
                  {t("notReceived")}
                </button>
              </div>
            </div>
          </div>
        </div>
      ))}

      {lastAddedHere && (
        <div class="section">
          <div class="banner">
            <div class="ico">
              <Icon name="check" />
            </div>
            <div style={{ flex: 1 }}>
              {st.chat?.notify ? (
                <>
                  <b>{t("addedTold")}</b>
                  <div class="btns" style={{ marginTop: "8px" }}>
                    <button class="btn soft sm" onClick={() => setLastAdded(null)}>
                      {t("done")}
                    </button>
                  </div>
                </>
              ) : !insideTelegram ? (
                <>
                  <b>{t("added")}</b>
                  <p>{t("addedWebHint")}</p>
                  <div class="btns" style={{ marginTop: "8px" }}>
                    {newsText ? <WhatsAppButton small text={newsText} label={t("tellWhatsApp")} onSent={() => setLastAdded(null)} /> : <span class="btn wa sm" aria-busy="true">…</span>}
                    <button class="btn soft sm" disabled={!newsText} onClick={async () => newsText && (await copyText(newsText)) && toast(t("shareCopied"))}>
                      <Icon name="copy" size={16} /> {t("shareCopy")}
                    </button>
                    <button class="btn soft sm" onClick={() => setLastAdded(null)}>
                      {t("later")}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <b>{t("added")}</b>
                  <div class="btns" style={{ marginTop: "8px" }}>
                    <button
                      class="btn tint sm"
                      onClick={async () => {
                        await shareCard(st, "expense", t, toast, { expense: lastAddedHere.id });
                        setLastAdded(null);
                      }}
                    >
                      <Icon name="share" size={16} /> {t("tellGroup")}
                    </button>
                    {!st.chat && (
                      <button
                        class="btn soft sm"
                        onClick={() => {
                          setLastAdded(null);
                          openAddToGroup(addToGroupLink(st.invite));
                        }}
                      >
                        <Icon name="bell" size={16} /> {t("alwaysTell")}
                      </button>
                    )}
                    <button class="btn soft sm" onClick={() => setLastAdded(null)}>
                      {t("later")}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {joinedCount <= 1 && !lastAddedHere && (
        <div class="section">
          <div class="banner">
            <div class="ico">
              <Icon name="users" />
            </div>
            <div style={{ flex: 1 }}>
              <b>{t("inviteCardTitle")}</b>
              <p>{t("inviteCardBody")}</p>
              <button class="btn primary sm" onClick={() => shareCard(st, "invite", t, toast)}>
                <Icon name="share" size={16} /> {t("inviteButton")}
              </button>
            </div>
          </div>
        </div>
      )}

      {insideTelegram && !me.canDm && !dmDismissed && joinedCount > 1 && !lastAddedHere && incoming.length === 0 && (
        <div class="section">
          <div class="banner">
            <div class="ico">
              <Icon name="bell" />
            </div>
            <div style={{ flex: 1 }}>
              <b>{t("dmTitle")}</b>
              <p>{t("dmBody")}</p>
              <div class="btns">
                <button class="btn tint sm" onClick={allowDm}>
                  {t("dmButton")}
                </button>
                <button class="btn soft sm" onClick={() => setDmDismissed(true)}>
                  {t("later")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      </div>
      <div class="col-b">
      {st.recurring.length > 0 && (
        <Section head={t("monthly")}>
          {st.recurring.map((r) => (
            <div class="row" key={r.id}>
              {r.category ? (
                <div class="avatar sm emoji" style={{ fontSize: "17px" }}>
                  {labelEmoji(st, r.category)}
                </div>
              ) : (
                <span class="sq" style={{ background: TINT.teal }}>
                  <Icon name="repeat" size={16} />
                </span>
              )}
              <div class="grow">
                <div class="title">{r.title}</div>
                <div class="sub">
                  {fmt(r.amount)} · {t("monthlyDay", { day: r.day })}
                </div>
              </div>
              <button class="btn soft sm" onClick={() => stopRecurring(r.id, r.title)}>
                {t("stop")}
              </button>
            </div>
          ))}
        </Section>
      )}

      {catTotals.length > 0 && (
        <>
          <div class="month">{t("thisMonthBy")}</div>
          <div class="cat-sum" style={{ padding: "0 16px 4px" }}>
            {activeFilter && (
              <button class="cat-chip" onClick={() => (haptic.select(), setFilter(null))}>
                {t("showAll")}
              </button>
            )}
            {catTotals.map(([c, total]) => (
              <button
                key={c}
                class={`cat-chip ${activeFilter === c ? "on" : ""}`}
                aria-pressed={activeFilter === c}
                aria-label={`${labelName(st, c, t)}: ${fmt(total)}`}
                onClick={() => (haptic.select(), setFilter(activeFilter === c ? null : c))}
              >
                <span>{labelEmoji(st, c)}</span>
                <b>{fmt(total)}</b>
              </button>
            ))}
          </div>
        </>
      )}

      {items.length === 0 && activeFilter ? (
        <div class="section empty">
          <p>{t("noneInCategory")}</p>
        </div>
      ) : items.length === 0 ? (
        <div class="section empty">
          <Mascot />
          <b>{t("noExpenses")}</b>
          <p>{t("noExpensesBody")}</p>
        </div>
      ) : (
        [...byMonth.entries()].map(([month, list]) => (
          <div key={month}>
            <div class="month">{monthLabel(month, locale)}</div>
            <div class="section">
              {list.map((it) =>
                it.kind === "expense" ? (
                  <ExpenseRow key={it.e.id} e={it.e} st={st} onOpen={() => push({ name: "expense", id, expenseId: it.e.id })} />
                ) : (
                  <PaymentRow key={it.p.id} p={it.p} st={st} onOpen={() => cancelPayment(it.p)} />
                ),
              )}
            </div>
          </div>
        ))
      )}

      </div>
      </div>

      <MainAction text={t("addExpense")} onClick={() => push({ name: "expense", id })} />
    </div>
  );
}

function ExpenseRow({ e, st, onOpen }: { e: Expense; st: GroupState; onOpen: () => void }) {
  const { t, locale } = useI18n();
  const fmt = (c: number) => money(c, st.currency, locale);
  const mine = st.myMemberId!;
  const payer = st.members.find((m) => m.id === e.payer);
  const myShare = e.shares.find((s) => s.member === mine)?.amount ?? 0;
  let side: preact.JSX.Element;
  if (e.payer === mine) side = <div class="sub pos">{t("youLent", { amount: fmt(e.amount - myShare) })}</div>;
  else if (myShare > 0) side = <div class="sub neg">{t("yourPart", { amount: fmt(myShare) })}</div>;
  else side = <div class="sub">{t("notInvolved")}</div>;
  return (
    <button class="row" onClick={() => (haptic.tap(), onOpen())}>
      {e.category ? (
        <div class="avatar emoji" role="img" aria-label={labelName(st, e.category, t)}>
          {labelEmoji(st, e.category)}
        </div>
      ) : payer ? (
        <Avatar member={payer} />
      ) : (
        <div class="avatar" />
      )}
      <div class="grow">
        <div class="title">
          {e.recurringId && <Icon name="repeat" size={14} />} {e.title}
        </div>
        <div class="sub">
          {e.payer === mine ? t("youPaid") : t("paidBy", { name: payer?.name ?? "?" })} · {shortDate(e.date, locale)}
          {e.orig && ` · ${t("paidIn", { amount: money(e.orig.amount, e.orig.currency, locale) })}`}
        </div>
      </div>
      <div class="end">
        <div class="amount">{fmt(e.amount)}</div>
        {side}
      </div>
    </button>
  );
}

function PaymentRow({ p, st, onOpen }: { p: Payment; st: GroupState; onOpen: () => void }) {
  const { t, locale } = useI18n();
  const name = (mid: string) => st.members.find((m) => m.id === mid)?.name ?? "?";
  const mine = st.myMemberId;
  const canCancel = st.isOwner || p.from === mine || p.to === mine;
  const inner = (
    <>
      <div class="avatar">
        <Icon name="wallet" size={18} />
      </div>
      <div class="grow">
        <div class="title">{t("paymentRow", { from: name(p.from), to: name(p.to) })}</div>
        <div class="sub">{t("paymentSub", { date: shortDate(p.createdAt.slice(0, 10), locale) })}</div>
      </div>
      <div class="end">
        <div class="amount">{money(p.amount, st.currency, locale)}</div>
      </div>
    </>
  );
  return canCancel ? (
    <button class="row pay" onClick={() => (haptic.tap(), onOpen())}>
      {inner}
    </button>
  ) : (
    <div class="row pay">{inner}</div>
  );
}
