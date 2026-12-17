// First visit from a plain browser: pick your name in the kitty you were invited to, or just say who you are.
import { useEffect, useState } from "preact/hooks";
import type { WebInvite } from "../../../shared/types";
import { api, ApiError } from "../api";
import { useI18n, type T } from "../i18n";
import { Avatar, Mascot, Section } from "../ui";
import { isStandalone, setWebToken, tokenFromText } from "../web";
import { TelegramLogin } from "../TelegramLogin";

const NEW = "__new__";

function errorText(e: unknown, t: T): string {
  if (e instanceof ApiError && e.code === "too_many") return t("webTooMany");
  if (e instanceof ApiError && e.code === "claimed") return t("webClaimed");
  return t("error");
}

/** Signs this browser in, then reloads the app as that person. */
export function useStart(onDone: () => void) {
  const { t, lang } = useI18n();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const start = async (b: { name?: string; invite?: string; claim?: string }) => {
    setBusy(true);
    setErr(null);
    try {
      const { token } = await api.webStart({ ...b, lang });
      setWebToken(token);
      onDone();
    } catch (e) {
      setErr(errorText(e, t));
      setBusy(false);
    }
  };
  return { busy, err, start };
}

/** Where Pari works. Official logos, small and beside the name, as both brands' guidelines ask. */
function Platforms() {
  const { t } = useI18n();
  return (
    <>
      <div class="section">
        <a class="row platform" href="https://t.me/PariCassaBot">
          <img src="/brands/telegram.svg" width={30} height={30} alt="" />
          <div class="grow">
            <div class="title">Telegram</div>
            <div class="sub">{t("webViaTelegram")}</div>
          </div>
        </a>
        <div class="row platform">
          <img src="/brands/whatsapp.svg" width={30} height={30} alt="" />
          <div class="grow">
            <div class="title">WhatsApp</div>
            <div class="sub">{t("webViaWhatsApp")}</div>
          </div>
        </div>
      </div>
    </>
  );
}

function NotAffiliated() {
  const { t } = useI18n();
  return <p class="center muted" style={{ fontSize: "12.5px", margin: "22px 12px 0" }}>{t("webNotAffiliated")}</p>;
}

/** Someone who already uses Pari elsewhere (e.g. Safari, before adding it to the home screen) signs in with their personal link. */
export function HaveLink({ onDone, expanded = false }: { onDone: () => void; expanded?: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(expanded || isStandalone());
  const [text, setText] = useState("");
  const [bad, setBad] = useState(false);
  const use = (value: string) => {
    const token = tokenFromText(value);
    if (!token) return setBad(true);
    setWebToken(token);
    onDone();
  };
  if (!open)
    return (
      <p class="center" style={{ margin: "14px 0 0" }}>
        <button class="linkish" onClick={() => setOpen(true)}>
          {t("webHaveLink")}
        </button>
      </p>
    );
  return (
    <div class="section" style={{ marginTop: "16px" }}>
      <div class="field">
        <label for="web-link">{t("webHaveLink")}</label>
        <input id="web-link" value={text} autoComplete="off" autoCapitalize="off" spellcheck={false} placeholder="https://pari.emanueletech.com/#k=…" onInput={(e) => (setText(e.currentTarget.value), setBad(false))} />
      </div>
      {bad && <p class="err" style={{ margin: "0 16px 10px" }}>{t("webLinkInvalid")}</p>}
      <div class="btns pad" style={{ paddingTop: 0 }}>
        {typeof navigator.clipboard?.readText === "function" && (
          <button class="btn soft sm" onClick={async () => navigator.clipboard.readText().then((v) => (setText(v), use(v)), () => undefined)}>
            {t("webPasteLink")}
          </button>
        )}
        <button class="btn tint sm" disabled={!text.trim()} onClick={() => use(text)}>
          {t("webEnter")}
        </button>
      </div>
    </div>
  );
}

export function WebWelcome({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const { busy, err, start } = useStart(onDone);
  const go = () => name.trim() && start({ name: name.trim() });

  return (
    <div class="screen">
      <div class="section">
        <div class="center" style={{ padding: "22px 18px 8px" }}>
          <Mascot size={84} />
          <h1 style={{ margin: "8px 0 4px" }}>Pari</h1>
          <p class="muted" style={{ margin: 0 }}>{t("webTagline")}</p>
        </div>
      </div>
      <Platforms />
      <div class="section">
        <div class="field">
          <label for="web-name">{t("webYourName")}</label>
          <input id="web-name" value={name} maxLength={40} autoComplete="given-name" placeholder={t("webNamePh")} onInput={(e) => setName(e.currentTarget.value)} onKeyDown={(e) => e.key === "Enter" && go()} />
        </div>
      </div>
      <div class="section-foot" style={{ marginTop: "-6px" }}>{t("webNoAccount")}</div>
      {err && <p class="err center">{err}</p>}
      <button class="btn primary block" disabled={busy || !name.trim()} onClick={go}>
        {busy ? "…" : t("webStart")}
      </button>
      <div class="or-sep">{t("webOr")}</div>
      <TelegramLogin onDone={onDone} />
      <p class="center muted" style={{ fontSize: "13px", margin: "6px 12px 0" }}>{t("webTelegramLoginHint")}</p>
      <HaveLink onDone={onDone} />
      <NotAffiliated />
    </div>
  );
}

export function WebJoin({ invite, onDone, onInvalid }: { invite: string; onDone: () => void; onInvalid: () => void }) {
  const { t } = useI18n();
  const [info, setInfo] = useState<WebInvite | null>(null);
  const [missing, setMissing] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  const [name, setName] = useState("");
  const { busy, err, start } = useStart(onDone);

  useEffect(() => {
    api.webInvite(invite).then(setInfo).catch(() => setMissing(true));
  }, [invite]);

  if (missing)
    return (
      <div class="screen center" style={{ paddingTop: "16vh" }}>
        <Mascot size={90} />
        <h1>{t("webBadLink")}</h1>
        <p class="muted">{t("webBadLinkBody")}</p>
        <button class="btn primary" onClick={onInvalid}>
          {t("webStart")}
        </button>
      </div>
    );
  if (!info) return <div class="spinner" />;

  const free = info.members.filter((m) => !m.claimed);
  const chosen = info.members.find((m) => m.id === pick);
  const go = () => {
    if (pick === NEW) name.trim() && start({ invite, name: name.trim() });
    else if (pick) start({ invite, claim: pick });
  };
  const label = pick === NEW ? (name.trim() ? t("webEnterAs", { name: name.trim() }) : t("webEnter")) : chosen ? t("webEnterAs", { name: chosen.name }) : t("webPickName");

  return (
    <div class="screen">
      <div class="section">
        <div class="center" style={{ padding: "20px 16px 16px" }}>
          <Mascot size={76} />
          <h1 style={{ margin: "8px 0 2px" }}>{info.name}</h1>
          <p class="muted" style={{ margin: 0 }}>{info.creator ? t("webInvitedBy", { name: info.creator }) : t("webInvited")}</p>
        </div>
      </div>
      <Section head={t("webWhoAreYou")}>
        {info.members.map((m) => (
          <button key={m.id} class={`row ${pick === m.id ? "picked" : ""}`} disabled={m.claimed || busy} onClick={() => setPick(m.id)}>
            <Avatar member={{ id: m.id, name: m.name, photo: null, userId: m.claimed ? 1 : null }} />
            <div class="grow">
              <div class="title">{m.name}</div>
              <div class="sub">{m.claimed ? t("webAlreadyIn") : t("webNotYet")}</div>
            </div>
            {!m.claimed && <span class={`btn sm ${pick === m.id ? "primary" : "soft"}`}>{t("webItsMe")}</span>}
          </button>
        ))}
        <button class={`row ${pick === NEW ? "picked" : ""}`} disabled={busy} onClick={() => setPick(NEW)}>
          <div class="avatar ghost">＋</div>
          <div class="grow">
            <div class="title" style={{ color: "var(--link)" }}>{free.length ? t("webNotListed") : t("webNewHere")}</div>
          </div>
        </button>
        {pick === NEW && (
          <div class="field">
            <label for="web-name">{t("webYourName")}</label>
            <input id="web-name" value={name} maxLength={40} autoFocus autoComplete="given-name" placeholder={t("webNamePh")} onInput={(e) => setName(e.currentTarget.value)} onKeyDown={(e) => e.key === "Enter" && go()} />
          </div>
        )}
      </Section>
      <div class="section-foot" style={{ marginTop: "-6px" }}>{t("webNoAccount")}</div>
      {err && <p class="err center">{err}</p>}
      <div class="fab-wrap">
        <button class="btn primary" disabled={busy || !pick || (pick === NEW && !name.trim())} onClick={go}>
          {busy ? "…" : label}
        </button>
      </div>
      <div class="or-sep">{t("webOr")}</div>
      <TelegramLogin onDone={onDone} />
      <p class="center muted" style={{ fontSize: "13px", margin: "6px 12px 0" }}>{t("webJoinTelegramHint")}</p>
      <NotAffiliated />
    </div>
  );
}
