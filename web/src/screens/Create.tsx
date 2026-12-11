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
  const fromChat = boot.chatPeople ?? [];
  const [picked, setPicked] = useState<Set<number>>(() => new Set(fromChat.map((p) => p.userId)));
  const togglePick = (uid: number) => {
    haptic.select();
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(uid)) n.delete(uid);
      else n.add(uid);
      return n;
    });
  };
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
      const { id } = await api.createGroup({ name: name.trim(), currency, members: pending, people: [...picked] });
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

      {boot.chatPeople && (
        <Section head={boot.chatTitle ? t("fromGroup", { title: boot.chatTitle }) : t("fromThisGroup")}>
          {fromChat.length > 0 && (
            <div class="chips">
              {fromChat.map((p) => (
                <button key={p.userId} class={`chip pick ${picked.has(p.userId) ? "on" : ""}`} aria-pressed={picked.has(p.userId)} onClick={() => togglePick(p.userId)}>
                  {picked.has(p.userId) ? "✓ " : ""}
                  {p.name}
                </button>
              ))}
            </div>
          )}
          <div class="chips-note">
            {boot.chatSize ? t("groupKnown", { size: boot.chatSize, known: fromChat.length + 1 }) : t("groupKnownNoSize")}
          </div>
        </Section>
      )}

      <Section head={`${t("whoIsIn")} · ${t("optional")}`} foot={t("createPeopleHint")}>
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
