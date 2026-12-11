import { useEffect, useMemo, useState } from "preact/hooks";
import type { Bootstrap } from "../../shared/types";
import { api } from "./api";
import { I18n, LOCALES, makeT, useI18n } from "./i18n";
import { Create } from "./screens/Create";
import { ExpenseForm } from "./screens/ExpenseForm";
import { Group } from "./screens/Group";
import { History } from "./screens/History";
import { Home } from "./screens/Home";
import { Join } from "./screens/Join";
import { Settings } from "./screens/Settings";
import { Tutorial } from "./screens/Tutorial";
import { Settle } from "./screens/Settle";
import { StoreProvider, useStore, type View } from "./store";
import { insideTelegram, tg } from "./tg";
import { Mascot, ToastProvider } from "./ui";
import { pickLang } from "../../shared/types";

function firstViews(b: Bootstrap): View[] {
  if (b.openGroup) return [{ name: "home" }, b.needsJoin ? { name: "join", id: b.openGroup } : { name: "group", id: b.openGroup }];
  if (b.chatWithoutGroup) return [{ name: "home" }, { name: "create" }];
  return [{ name: "home" }];
}

function Router() {
  const { stack, pop, me } = useStore();
  const view = stack[stack.length - 1];
  const i18n = useMemo(() => ({ t: makeT(me.lang), lang: me.lang, locale: LOCALES[me.lang] }), [me.lang]);

  useEffect(() => {
    if (!tg?.BackButton) return;
    const onBack = () => pop();
    tg.BackButton.onClick(onBack);
    return () => tg!.BackButton.offClick(onBack);
  }, []);
  useEffect(() => {
    if (!tg?.BackButton) return;
    if (stack.length > 1) tg.BackButton.show();
    else tg.BackButton.hide();
    window.scrollTo(0, 0);
  }, [stack.length, view]);

  let screen;
  switch (view.name) {
    case "home":
      screen = <Home />;
      break;
    case "create":
      screen = <Create />;
      break;
    case "join":
      screen = <Join id={view.id} />;
      break;
    case "group":
      screen = <Group id={view.id} />;
      break;
    case "expense":
      screen = <ExpenseForm id={view.id} expenseId={view.expenseId} />;
      break;
    case "settle":
      screen = <Settle id={view.id} />;
      break;
    case "history":
      screen = <History id={view.id} />;
      break;
    case "settings":
      screen = <Settings id={view.id} />;
      break;
    case "tutorial":
      screen = <Tutorial />;
      break;
  }
  return (
    <I18n.Provider value={i18n}>
      <div key={stack.length + view.name}>{screen}</div>
    </I18n.Provider>
  );
}

function Outside() {
  const { t } = useI18n();
  return (
    <div class="screen center" style={{ paddingTop: "18vh" }}>
      <Mascot size={110} />
      <h1>{t("outsideTitle")}</h1>
      <p class="muted">{t("outsideBody")}</p>
      <a class="btn primary" href="https://t.me/PariCassaBot" style={{ textDecoration: "none", marginTop: "12px" }}>
        {t("outsideButton")}
      </a>
    </div>
  );
}

export function App() {
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [failed, setFailed] = useState(false);
  const fallbackLang = pickLang(tg?.initDataUnsafe?.user?.language_code ?? navigator.language);
  const i18n = useMemo(() => ({ t: makeT(fallbackLang), lang: fallbackLang, locale: LOCALES[fallbackLang] }), []);

  const load = () => {
    setFailed(false);
    api
      .bootstrap()
      .then(setBoot)
      .catch(() => setFailed(true));
  };
  useEffect(() => {
    if (insideTelegram) load();
  }, []);

  if (!insideTelegram)
    return (
      <I18n.Provider value={i18n}>
        <Outside />
      </I18n.Provider>
    );
  if (failed)
    return (
      <I18n.Provider value={i18n}>
        <div class="screen center" style={{ paddingTop: "22vh" }}>
          <Mascot size={90} />
          <p>{i18n.t("error")}</p>
          <button class="btn primary" onClick={load}>
            {i18n.t("retry")}
          </button>
        </div>
      </I18n.Provider>
    );
  if (!boot) return <div class="spinner" />;
  return (
    <ToastProvider>
      <StoreProvider initial={boot} first={firstViews(boot)}>
        <Router />
      </StoreProvider>
    </ToastProvider>
  );
}
