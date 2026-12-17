// The sign-in form inside the public page. The Worker already sent the same markup (landing.ts), so
// nothing moves when the app takes over; a name typed in the meantime is kept.
import { render } from "preact";
import { useContext, useLayoutEffect, useState } from "preact/hooks";
import { I18n, useI18n } from "../i18n";
import { landingEntry, landingTexts, showLanding } from "../landing";
import { BOT_USERNAME } from "../store";
import { TelegramLogin } from "../TelegramLogin";
import { HaveLink, useStart } from "./WebEntry";

function Entry({ typed, onDone }: { typed: string; onDone: () => void }) {
  const { t } = useI18n();
  const [name, setName] = useState(typed);
  const [already, setAlready] = useState(false);
  const { busy, err, start } = useStart(onDone);
  const go = () => {
    if (busy) return;
    if (name.trim()) start({ name: name.trim() });
    else document.getElementById("web-name")?.focus();
  };
  return (
    <>
      <label for="web-name">{t("webYourName")}</label>
      <div class="lp-name">
        <input id="web-name" value={name} maxLength={40} autoComplete="given-name" placeholder={t("webNamePh")} onInput={(e) => setName(e.currentTarget.value)} onKeyDown={(e) => e.key === "Enter" && go()} />
        <button type="button" disabled={busy} onClick={go}>
          {busy ? "…" : t("webStart")}
        </button>
      </div>
      <p class="lp-note">{landingTexts.note}</p>
      <a class="lp-tg" href={`https://t.me/${BOT_USERNAME}`}>
        <img src="/brands/telegram.svg" width={26} height={26} alt="" />
        {landingTexts.openTelegram}
      </a>
      {err && <p class="err" role="alert">{err}</p>}
      {already ? (
        <div>
          <TelegramLogin onDone={onDone} />
          <p class="lp-note" style={{ textAlign: "center", margin: "6px 0 14px" }}>{t("webTelegramLoginHint")}</p>
          <HaveLink onDone={onDone} expanded />
        </div>
      ) : (
        <button type="button" class="lp-already" onClick={() => setAlready(true)}>
          {landingTexts.already}
        </button>
      )}
    </>
  );
}

/** Shows the page instead of the app and brings its form to life. Once signed in, the app takes the screen back. */
export function Landing({ onDone }: { onDone: () => void }) {
  const i18n = useContext(I18n);
  useLayoutEffect(() => {
    const typed = landingEntry!.querySelector("input")?.value ?? "";
    showLanding(true);
    render(
      <I18n.Provider value={i18n}>
        <Entry typed={typed} onDone={onDone} />
      </I18n.Provider>,
      landingEntry!,
    );
    return () => {
      render(null, landingEntry!);
      showLanding(false);
      window.scrollTo(0, 0);
    };
  }, []);
  return null;
}
