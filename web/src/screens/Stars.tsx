// Pages paid in Telegram Stars, laid out like Telegram's own Stars picker: "Buy a coffee" and Pari Plus.
import { useEffect } from "preact/hooks";
import { PLUS_PRICES, TIP_AMOUNTS, TIP_NAMES } from "../../../shared/plus";
import { api } from "../api";
import { useI18n } from "../i18n";
import type { IconName } from "../icons";
import { BOT_USERNAME, useStore } from "../store";
import { haptic, insideTelegram, openInvoice, openLink } from "../tg";
import { celebrate, Credits, Hero, Icon, Section, StarCard, useToast } from "../ui";
import { TINT } from "../icons";


export function Tip() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { me, setMe } = useStore();

  const tip = async (stars: number) => {
    try {
      const { url } = await api.tipInvoice(stars);
      if ((await openInvoice(url)) !== "paid") return;
      haptic.success();
      celebrate();
      setMe({ ...me, supporter: true, starsGiven: me.starsGiven + stars });
      toast(t("tipThanks"));
    } catch {
      haptic.error();
      toast(t("error"));
    }
  };

  const setListing = async (listing: "username" | "name" | "no") => {
    try {
      setMe(await api.updateMe({ listing }));
      haptic.select();
    } catch {
      toast(t("error"));
    }
  };

  return (
    <div class="screen with-hero">
      <Hero small title={t("tipNav")} text={t("tipFoot")} />
      <div class="section-head">{t("starsHow")}</div>
      <div class="stars-grid">
        {TIP_AMOUNTS.map((n, i) => (
          <StarCard key={n} stars={n} copies={i} name={TIP_NAMES[lang][n]} badge={n === 100 ? t("popular") : undefined} onClick={() => tip(n)} />
        ))}
      </div>
      {me.supporter && <div class="plus-on">{t("tipThanks")}</div>}
      {me.starsGiven > 0 && (
        <Section>
          <div class="field">
            <label for="listing">{t("listingLabel")}</label>
            <select id="listing" value={me.listing ?? "no"} onChange={(e) => setListing(e.currentTarget.value as "username" | "name" | "no")}>
              {me.username && <option value="username">{t("listingUser")}</option>}
              <option value="name">{t("listingNameOpt")}</option>
              <option value="no">{t("listingNoOpt")}</option>
            </select>
          </div>
        </Section>
      )}
      <button class="link-btn see-supporters" onClick={() => openLink(`${location.origin}/supporters?lang=${lang}`)}>
        {t("seeSupporters")} →
      </button>
      <p class="note">{t("tipNote")}</p>
      <Credits />
    </div>
  );
}

const PERKS: [IconName, keyof typeof TINT, "plusPerkReceipt" | "plusPerkFx" | "plusPerkLabels"][] = [
  ["camera", "blue", "plusPerkReceipt"],
  ["globe", "teal", "plusPerkFx"],
  ["tag", "orange", "plusPerkLabels"],
];

export function Plus({ id }: { id: string }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { groups, putGroup, loadGroup } = useStore();
  const st = groups[id];

  useEffect(() => {
    if (!st) loadGroup(id).catch(() => toast(t("error")));
  }, [id]);
  // Browser: Plus is paid in Telegram, so check again when the person comes back to this tab.
  useEffect(() => {
    if (insideTelegram) return;
    const back = () => document.visibilityState === "visible" && api.group(id).then(putGroup, () => undefined);
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [id]);

  // Stars: open Telegram's invoice, then wait for the bot to record the payment.
  const buy = async (plan: "month" | "forever") => {
    try {
      const { url } = await api.plusInvoice(id, plan);
      if ((await openInvoice(url)) !== "paid") return;
      haptic.success();
      celebrate();
      toast(t("plusWaiting"));
      for (let i = 0; i < 8; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        const fresh = await api.group(id);
        putGroup(fresh);
        if (fresh.plus.active) return toast(t("plusActivated"));
      }
    } catch {
      haptic.error();
      toast(t("error"));
    }
  };

  return (
    <div class="screen with-hero">
      <Hero small title="Pari Plus" text={t("plusFoot")} />
      <Section>
        {PERKS.map(([icon, tint, key]) => (
          <div class="row nav" key={key}>
            <span class="sq" style={{ background: TINT[tint] }}>
              <Icon name={icon} size={18} />
            </span>
            <div class="grow">
              <div class="title wrap">{t(key)}</div>
            </div>
          </div>
        ))}
      </Section>
      {st?.plus.active && (
        <div class="plus-on">
          {st.plus.forever ? t("plusActiveForever") : t("plusActiveUntil", { date: new Date(st.plus.until!).toLocaleDateString(locale, { day: "numeric", month: "long" }) })}
        </div>
      )}
      {st && !st.plus.forever && insideTelegram && (
        <>
          <div class="section-head">{t("plusPick")}</div>
          <div class="stars-grid">
            {!st.plus.active && <StarCard stars={PLUS_PRICES.month} copies={1} name={t("plusMonthName")} onClick={() => buy("month")} />}
            <StarCard stars={PLUS_PRICES.forever} copies={3} name={t("plusForeverName")} badge={t("plusBest")} onClick={() => buy("forever")} />
          </div>
        </>
      )}
      {st && !st.plus.forever && !insideTelegram && (
        <Section>
          <div class="pad">
            <p class="muted" style={{ margin: "0 0 10px", fontSize: "14px" }}>{t("plusViaTelegram")}</p>
            <a class="btn soft block tg-btn" href={`https://t.me/${BOT_USERNAME}?start=plus_${id}`} target="_blank" rel="noopener">
              <img src="/brands/telegram.svg" width={20} height={20} alt="" />
              {t("plusActivateTelegram")}
            </a>
          </div>
        </Section>
      )}
      <Credits />
    </div>
  );
}
