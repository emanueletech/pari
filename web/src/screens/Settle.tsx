import { api } from "../api";
import { decimal, money, revolutLink } from "../format";
import { useI18n } from "../i18n";
import { shareCard } from "../share";
import { useStore } from "../store";
import { confirm, copyText, haptic, openLink } from "../tg";
import { Avatar, Icon, Mascot, Section, useToast } from "../ui";

export function Settle({ id }: { id: string }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { groups, putGroup } = useStore();
  const st = groups[id];
  if (!st?.myMemberId) return <div class="spinner" />;
  const mine = st.myMemberId;
  const fmt = (c: number) => money(c, st.currency, locale);
  const member = (mid: string) => st.members.find((m) => m.id === mid)!;
  const pendingOut = st.payments.filter((p) => p.status === "pending" && p.from === mine);
  const pendingIn = st.payments.filter((p) => p.status === "pending" && p.to === mine);

  const record = async (from: string, to: string, amount: number, question: string) => {
    if (!(await confirm(question))) return;
    try {
      putGroup(await api.addPayment(id, { from, to, amount }));
      haptic.success();
      toast(t("done"));
    } catch {
      haptic.error();
      toast(t("error"));
    }
  };

  const remind = async (mid: string) => {
    haptic.tap();
    try {
      const r = await api.remind(id, mid);
      if (r.sent) {
        haptic.success();
        toast(t("reminded", { name: member(mid).name }));
      } else if (r.reason === "too_soon") toast(t("tooSoon", { name: member(mid).name }));
      else if (await confirm(t("remindShare", { name: member(mid).name }))) await shareCard(st, "remind", t, toast, { member: mid });
    } catch {
      toast(t("error"));
    }
  };

  const resolve = async (pid: string, accept: boolean) => {
    putGroup(await api.resolvePayment(id, pid, accept));
    haptic.success();
  };

  let smartLine: string | null = null;
  if (st.plan.length === 1) smartLine = t("smartOne");
  else if (st.plan.length > 1) smartLine = st.naiveCount > st.plan.length ? t("smart", { n: st.plan.length, m: st.naiveCount }) : t("smartSimple", { n: st.plan.length });

  return (
    <div class="screen">
      <h1>{t("settleTitle")}</h1>

      {st.plan.length === 0 && pendingOut.length === 0 && pendingIn.length === 0 ? (
        <div class="section empty">
          <Mascot />
          <b>{t("everyoneEven")}</b>
          <p>{t("everyoneEvenBody")}</p>
        </div>
      ) : (
        smartLine && (
          <div class="smart">
            <Icon name="sparkle" /> {smartLine}
          </div>
        )
      )}

      {pendingIn.length > 0 && (
        <div class="section">
          {pendingIn.map((p) => (
            <div class="transfer" key={p.id}>
              <div class="line">
                <Avatar member={member(p.from)} size="sm" />
                <div class="who">{t("pendingForYou", { name: member(p.from).name, amount: fmt(p.amount) })}</div>
              </div>
              <div class="btns">
                <button class="btn primary sm" onClick={() => resolve(p.id, true)}>
                  {t("received")}
                </button>
                <button class="btn soft sm" onClick={() => resolve(p.id, false)}>
                  {t("notReceived")}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {st.plan.length > 0 && (
        <div class="section">
          {st.plan.map((p) => {
            const from = member(p.from);
            const to = member(p.to);
            const waiting = pendingOut.find((x) => x.to === p.to);
            return (
              <div class="transfer" key={`${p.from}-${p.to}`}>
                <div class="line">
                  <div class="who">
                    <Avatar member={from} size="sm" />
                    <b>{from.isMe ? t("you") : from.name}</b>
                    <span class="arrow">
                      <Icon name="arrow" size={16} />
                    </span>
                    <Avatar member={to} size="sm" />
                    <b>{to.isMe ? t("you") : to.name}</b>
                  </div>
                  <div class={`amount ${p.from === mine ? "neg" : p.to === mine ? "pos" : ""}`} style={{ fontSize: "18px" }}>
                    {fmt(p.amount)}
                  </div>
                </div>

                {p.from === mine && (
                  <>
                    {waiting ? (
                      <div class="note">
                        <span class="pill">{t("waiting", { name: to.name })}</span>{" "}
                        <button class="link" onClick={() => resolve(waiting.id, false)}>
                          {t("withdraw")}
                        </button>
                      </div>
                    ) : (
                      <>
                        <div class="btns">
                          {to.paypal && (
                            <button class="btn tint sm" onClick={() => openLink(`https://paypal.me/${to.paypal}/${decimal(p.amount)}${st.currency}`)}>
                              {t("paypal")}
                            </button>
                          )}
                          {to.revolut && (
                            <button class="btn tint sm" onClick={() => openLink(revolutLink(to.revolut!, p.amount, st.currency, st.name))}>
                              {t("revolut")}
                            </button>
                          )}
                          {to.iban && (
                            <button
                              class="btn tint sm"
                              onClick={async () => {
                                if (await copyText(to.iban!)) {
                                  haptic.success();
                                  toast(t("ibanCopied"));
                                }
                              }}
                            >
                              <Icon name="copy" size={16} /> {t("copyIban")}
                            </button>
                          )}
                        </div>
                        {!to.paypal && !to.revolut && !to.iban && <div class="note">{t("noPayInfo", { name: to.name })}</div>}
                        {to.iban && <div class="note" style={{ fontFamily: "ui-monospace, monospace", fontSize: "12.5px" }}>{to.iban.replace(/(.{4})/g, "$1 ").trim()}</div>}
                        <div class="btns">
                          <button class="btn primary sm" onClick={() => record(p.from, p.to, p.amount, t("paidConfirm", { name: to.name, amount: fmt(p.amount) }))}>
                            <Icon name="check" size={16} /> {t("iPaid")}
                          </button>
                        </div>
                      </>
                    )}
                  </>
                )}

                {p.to === mine && (
                  <div class="btns">
                    <button class="btn primary sm" onClick={() => record(p.from, p.to, p.amount, t("gotConfirm", { name: from.name, amount: fmt(p.amount) }))}>
                      {t("gotIt")}
                    </button>
                    <button class="btn soft sm" onClick={() => remind(p.from)}>
                      <Icon name="bell" size={16} /> {t("remind")}
                    </button>
                  </div>
                )}

                {p.from !== mine && p.to !== mine && !to.userId && (
                  <div class="btns">
                    <button class="btn soft sm" onClick={() => record(p.from, p.to, p.amount, t("recordConfirm", { from: from.name, to: to.name, amount: fmt(p.amount) }))}>
                      {t("recordPayment")}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {st.plan.length > 0 && (
        <button class="btn soft block" onClick={() => shareCard(st, "summary", t, toast)}>
          <Icon name="share" /> {t("shareSummary")}
        </button>
      )}
    </div>
  );
}
