// Telegram's own "Log in with Telegram" button (core.telegram.org/widgets/login), for Pari in a browser.
// Telegram draws the button in its iframe; we only receive the signed user data and send it to the server.
import { useEffect, useRef, useState } from "preact/hooks";
import { api } from "./api";
import { useI18n } from "./i18n";
import { BOT_USERNAME } from "./store";
import { setWebToken } from "./web";

declare global {
  interface Window {
    __pariTelegramAuth?: (user: Record<string, unknown>) => void;
  }
}

export function TelegramLogin({ onDone }: { onDone: () => void }) {
  const { t, lang } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    window.__pariTelegramAuth = async (user) => {
      setBusy(true);
      setErr(false);
      try {
        const { token } = await api.webTelegram({ auth: user, lang });
        setWebToken(token);
        onDone();
      } catch {
        setErr(true);
        setBusy(false);
      }
    };
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://telegram.org/js/telegram-widget.js?22";
    s.setAttribute("data-telegram-login", BOT_USERNAME);
    s.setAttribute("data-size", "large");
    s.setAttribute("data-radius", "12");
    s.setAttribute("data-lang", lang);
    s.setAttribute("data-userpic", "false");
    s.setAttribute("data-onauth", "__pariTelegramAuth(user)");
    box.current?.replaceChildren(s);
    return () => {
      delete window.__pariTelegramAuth;
    };
  }, [lang]);

  return (
    <div class="tg-login">
      <div ref={box} class="tg-login-box" aria-busy={busy} />
      {err && <p class="err center">{t("tgLoginFailed")}</p>}
    </div>
  );
}
