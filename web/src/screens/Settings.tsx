import { useState } from "preact/hooks";
import { CURRENCIES } from "../../../shared/money";
import { LANGS, type Lang } from "../../../shared/types";
import { api, ApiError } from "../api";
import { money } from "../format";
import { LANG_NAMES, useI18n } from "../i18n";
import { shareCard } from "../share";
import { addToGroupLink, useStore } from "../store";
import { confirm, copyText, haptic, insideTelegram, openAddToGroup, requestWriteAccess } from "../tg";
import { personalLink, webToken } from "../web";
import { TelegramLogin } from "../TelegramLogin";
import { Avatar, Icon, MainAction, NavRow, Section, Switch, useToast, Credits } from "../ui";

export function Settings({ id }: { id?: string }) {
  const { t, locale, lang: uiLang } = useI18n();
  const toast = useToast();
  const { me, setMe, groups, putGroup, refreshList, reset, push } = useStore();
  const st = id ? groups[id] : undefined;

  const [paypal, setPaypal] = useState(me.paypal ?? "");
  const [revolut, setRevolut] = useState(me.revolut ?? "");
  const [iban, setIban] = useState(me.iban ?? "");
  const [lang, setLang] = useState<Lang>(me.lang);
  const [gname, setGname] = useState(st?.name ?? "");
  const [currency, setCurrency] = useState(st?.currency ?? "EUR");
  const [newPerson, setNewPerson] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      setMe(await api.updateMe({ paypal: paypal || null, revolut: revolut || null, iban: iban || null, lang }));
      if (st && (gname.trim() !== st.name || currency !== st.currency)) {
        try {
          putGroup(await api.updateGroup(st.id, { name: gname.trim() || st.name, ...(currency !== st.currency ? { currency } : {}) }));
          await refreshList();
        } catch (e) {
          if (e instanceof ApiError && e.code === "currency_locked") {
            toast(t("currencyLocked"));
            setCurrency(st.currency);
            setBusy(false);
            return;
          }
          throw e;
        }
      }
      haptic.success();
      toast(t("saved"));
    } catch (e) {
      haptic.error();
      toast(e instanceof ApiError && e.code === "payment" ? t("errPayment") : t("error"));
    } finally {
      setBusy(false);
    }
  };

  const addPerson = async () => {
    const n = newPerson.trim();
    if (!st || !n) return;
    try {
      putGroup(await api.addMember(st.id, n));
      setNewPerson("");
      haptic.success();
    } catch {
      toast(t("error"));
    }
  };

  const setNotify = async (on: boolean) => {
    if (!st) return;
    try {
      putGroup(await api.updateGroup(st.id, { notify: on }));
    } catch {
      toast(t("error"));
    }
  };

  const unlink = async () => {
    if (!st || !(await confirm(t("groupNewsUnlinkConfirm")))) return;
    try {
      putGroup(await api.updateGroup(st.id, { unlinkChat: true }));
    } catch {
      toast(t("error"));
    }
  };

  const removeLabel = async (lid: string, name: string) => {
    if (!st || !(await confirm(t("deleteLabelConfirm", { name })))) return;
    try {
      putGroup(await api.deleteLabel(st.id, lid));
    } catch {
      toast(t("error"));
    }
  };

  const removeKitty = async () => {
    if (!st) return;
    let question: string;
    if (st.isOwner) {
      const open = Object.values(st.balances).reduce((sum, b) => sum + (b > 0 ? b : 0), 0);
      question = open > 0 ? t("deleteConfirmDebts", { name: st.name, amount: money(open, st.currency, locale) }) : t("deleteKittyConfirm", { name: st.name });
    } else question = t("leaveConfirm", { name: st.name });
    if (!(await confirm(question))) return;
    try {
      if (st.isOwner) await api.deleteGroup(st.id);
      else await api.leaveGroup(st.id);
      haptic.success();
      await refreshList().catch(() => {});
      reset({ name: "home" });
      toast(st.isOwner ? t("kittyDeleted") : t("kittyLeft"));
    } catch {
      haptic.error();
      toast(t("error"));
    }
  };

  const allowDm = async () => {
    if (await requestWriteAccess()) {
      await api.setDm(true).catch(() => {});
      setMe({ ...me, canDm: true });
      haptic.success();
    }
  };

  return (
    <div class="screen">
      <h1>{t("settingsTitle")}</h1>

      {st && (
        <>
          <Section head={t("thisKitty")}>
            <div class="field">
              <label>{t("name")}</label>
              <input value={gname} maxLength={40} onInput={(e) => setGname(e.currentTarget.value)} />
            </div>
            <div class="field">
              <label>{t("currency")}</label>
              <select value={currency} onChange={(e) => setCurrency(e.currentTarget.value)}>
                {CURRENCIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
          </Section>

          <Section head={t("peopleTitle")}>
            {st.members.map((m) => (
              <div class="row" key={m.id}>
                <Avatar member={m} size="sm" />
                <div class="grow">
                  <div class="title">
                    {m.isMe ? `${m.name} (${t("you")})` : m.name}
                    {m.supporter && (
                      <span class="badge" title={t("supporter")}>
                        <Icon name="star" size={11} /> {t("supporter")}
                      </span>
                    )}
                  </div>
                  {!m.userId && <div class="sub">{t("waitingToJoin")}</div>}
                </div>
              </div>
            ))}
            <div class="add-line" style={{ paddingTop: "10px" }}>
              <input value={newPerson} maxLength={40} placeholder={t("personPh")} onInput={(e) => setNewPerson(e.currentTarget.value)} onKeyDown={(e) => e.key === "Enter" && addPerson()} />
              <button class="btn tint sm" onClick={addPerson}>
                {t("addPerson")}
              </button>
            </div>
          </Section>
          <Section head={t("groupNews")} foot={t("groupNewsFoot")}>
            {st.chat ? (
              <>
                <div class="row plain">
                  <div class="grow">
                    <div class="title">{st.chat.title ? t("groupNewsLinked", { title: st.chat.title }) : t("groupNewsLinkedChat")}</div>
                    <div class="sub">{t("groupNewsNotify")}</div>
                  </div>
                  <Switch on={st.chat.notify} onChange={setNotify} label={t("groupNewsNotify")} />
                </div>
                <div class="btns pad" style={{ paddingTop: "4px" }}>
                  <button class="btn soft sm" onClick={() => openAddToGroup(addToGroupLink(st.invite))}>
                    {t("groupNewsChange")}
                  </button>
                  <button class="btn soft sm" onClick={unlink}>
                    {t("groupNewsUnlink")}
                  </button>
                </div>
              </>
            ) : (
              <div class="pad">
                <button class="btn tint block" onClick={() => (haptic.tap(), openAddToGroup(addToGroupLink(st.invite)))}>
                  <Icon name="bell" /> {t("groupNewsAdd")}
                </button>
              </div>
            )}
          </Section>
          <Section>
            <NavRow icon="star" tint="gold" title="Pari Plus" sub={t("plusSub")} value={st.plus.active ? t("plusOn") : undefined} onClick={() => push({ name: "plus", id: st.id })} />
          </Section>
          {st.labels.length > 0 && (
            <Section head={t("labelsHead")}>
              <div class="chips">
                {st.labels.map((l) => (
                  <span class="chip" key={l.id}>
                    {l.emoji} {l.name}
                    <button aria-label={t("deleteLabelConfirm", { name: l.name })} onClick={() => removeLabel(l.id, l.name)}>
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </Section>
          )}
          <button class="btn soft block" style={{ marginBottom: "6px" }} onClick={() => shareCard(st, "invite", t, toast)}>
            <Icon name="share" /> {t("invite")}
          </button>
        </>
      )}

      <Section head={t("yourPayments")} foot={t("paymentsHint")}>
        <div class="field">
          <label>{t("paypalLabel")}</label>
          <input value={paypal} placeholder="paypal.me/…" autoCapitalize="off" onInput={(e) => setPaypal(e.currentTarget.value)} />
        </div>
        <div class="field">
          <label>{t("revolutLabel")}</label>
          <input value={revolut} placeholder="revolut.me/…" autoCapitalize="off" onInput={(e) => setRevolut(e.currentTarget.value)} />
        </div>
        <div class="field">
          <label>{t("ibanLabel")}</label>
          <input value={iban} placeholder="IT60 X054 …" autoCapitalize="characters" onInput={(e) => setIban(e.currentTarget.value)} />
        </div>
      </Section>

      <Section>
        <div class="field">
          <label>{t("language")}</label>
          <select value={lang} onChange={(e) => setLang(e.currentTarget.value as Lang)}>
            {LANGS.map((l) => (
              <option key={l} value={l}>
                {LANG_NAMES[l]}
              </option>
            ))}
          </select>
        </div>
        {insideTelegram && <div class="row plain">
          <div class="grow">
            <div class="title">{t("messages")}</div>
            <div class="sub">{me.canDm ? t("messagesOn") : t("messagesOff")}</div>
          </div>
          {!me.canDm && (
            <button class="btn tint sm" onClick={allowDm}>
              {t("allow")}
            </button>
          )}
        </div>}
      </Section>

      {!insideTelegram && webToken() && (
        <Section head={t("accessHead")}>
          <div class="pad">
            {me.id > 0 ? (
              <p class="linked-tg" style={{ margin: "0 0 10px" }}>
                <img src="/brands/telegram.svg" width={18} height={18} alt="" /> {t("tgLinked", { name: me.username ? `@${me.username}` : me.firstName })}
              </p>
            ) : (
              <div style={{ marginBottom: "14px" }}>
                <p class="muted" style={{ margin: "0 0 8px", fontSize: "14px" }}>{t("tgLinkBody")}</p>
                <TelegramLogin onDone={() => location.reload()} />
              </div>
            )}
            <p class="muted" style={{ margin: 0, fontSize: "14px" }}>{t("accessBody", { name: me.firstName })}</p>
            <div class="access-link">{personalLink(webToken()!)}</div>
            <button class="btn tint sm" onClick={async () => (await copyText(personalLink(webToken()!))) && toast(t("accessCopied"))}>
              <Icon name="copy" size={16} /> {t("accessCopy")}
            </button>
          </div>
        </Section>
      )}


      {st && (
        <button class="btn danger block" style={{ marginBottom: "16px" }} onClick={removeKitty}>
          {st.isOwner ? t("deleteKitty") : t("leaveKitty")}
        </button>
      )}

      <Credits />

      <MainAction text={t("save")} onClick={save} loading={busy} />
    </div>
  );
}
