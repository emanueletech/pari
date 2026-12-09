import { useState } from "preact/hooks";
import { CURRENCIES } from "../../../shared/money";
import { api } from "../api";
import { useI18n } from "../i18n";
import { useStore } from "../store";
import { haptic } from "../tg";
import { MainAction, Section, useToast } from "../ui";

export function Create() {
  const { t } = useI18n();
  const toast = useToast();
  const { boot, me, setMe, refreshList, replace, putGroup, setBoot } = useStore();
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [people, setPeople] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [paypal, setPaypal] = useState(me.paypal ?? "");
  const [iban, setIban] = useState(me.iban ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const addPerson = () => {
    const n = draft.trim();
    if (!n) return;
    haptic.select();
    setPeople((p) => (p.includes(n) ? p : [...p, n]));
    setDraft("");
  };

  const submit = async () => {
    if (!name.trim()) {
      setErr(t("errName"));
      haptic.error();
      return;
    }
    setBusy(true);
    try {
      const pending = draft.trim() ? [...people, draft.trim()] : people;
      if ((paypal || null) !== me.paypal || (iban || null) !== me.iban) {
        try {
          setMe(await api.updateMe({ paypal: paypal || null, iban: iban || null }));
        } catch {
          toast(t("errPayment"));
          setBusy(false);
          return;
        }
      }
      const { id } = await api.createGroup({ name: name.trim(), currency, members: pending });
      const st = await api.group(id);
      putGroup(st);
      haptic.success();
      setBoot({ ...boot, chatWithoutGroup: false, openGroup: id });
      await refreshList();
      replace({ name: "group", id });
    } catch {
      haptic.error();
      toast(t("error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="screen">
      <h1>{boot.chatWithoutGroup ? t("createForChat") : t("createTitle")}</h1>
      <Section>
        <div class="field">
          <label>{t("name")}</label>
          <input value={name} maxLength={40} placeholder={t("namePh")} onInput={(e) => (setName(e.currentTarget.value), setErr(null))} />
        </div>
        <div class="field">
          <label>{t("currency")}</label>
          <select value={currency} onChange={(e) => setCurrency(e.currentTarget.value)}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </Section>
      {err && <div class="err">{err}</div>}

      <Section head={t("whoIsIn")} foot={t("whoIsInHint")}>
        <div class="chips">
          <span class="chip" style={{ paddingRight: "12px" }}>
            {me.firstName} ({t("you")})
          </span>
          {people.map((p) => (
            <span class="chip" key={p}>
              {p}
              <button aria-label={t("delete")} onClick={() => setPeople((x) => x.filter((y) => y !== p))}>
                ×
              </button>
            </span>
          ))}
        </div>
        <div class="add-line">
          <input
            value={draft}
            maxLength={40}
            placeholder={t("personPh")}
            onInput={(e) => setDraft(e.currentTarget.value)}
            onKeyDown={(e) => e.key === "Enter" && addPerson()}
          />
          <button class="btn tint sm" onClick={addPerson}>
            {t("addPerson")}
          </button>
        </div>
      </Section>

      <Section head={`${t("howYouGetPaid")} · ${t("optional")}`} foot={t("paymentsHint")}>
        <div class="field">
          <label>{t("paypalLabel")}</label>
          <input value={paypal} placeholder="paypal.me/…" autoCapitalize="off" onInput={(e) => setPaypal(e.currentTarget.value)} />
        </div>
        <div class="field">
          <label>{t("ibanLabel")}</label>
          <input value={iban} placeholder="IT60 X054 …" autoCapitalize="characters" onInput={(e) => setIban(e.currentTarget.value)} />
        </div>
      </Section>

      <MainAction text={t("createButton")} onClick={submit} loading={busy} />
    </div>
  );
}
