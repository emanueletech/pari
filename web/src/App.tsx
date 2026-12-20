import { useEffect, useMemo, useRef, useState } from "preact/hooks";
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
import { Plus, Tip } from "./screens/Stars";
import { StatsPage } from "./screens/Stats";
import { StoreProvider, useStore, type View } from "./store";
import { insideTelegram, tg } from "./tg";
import { WebJoin, WebWelcome } from "./screens/WebEntry";
import { Landing } from "./screens/LandingEntry";
import { landingEntry, landingLang, showLanding } from "./landing";
import { ShareSheet } from "./ShareSheet";
import { importTokenFromLink, inviteFromPath, isStandalone, setWebToken, webToken } from "./web";
import { ApiError } from "./api";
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
    window.scrollTo(0, 0);
    if (!insideTelegram || !tg?.BackButton) return;
    if (stack.length > 1) tg.BackButton.show();
    else tg.BackButton.hide();
  }, [stack.length, view]);

  // Screens slide in from the right when going forward and from the left when going back.
  const shown = useRef(stack.length);
  const dir = stack.length >= shown.current ? "push" : "pop";
  shown.current = stack.length;

  // In a browser the phone's own back gesture goes back a screen too.
  const depth = useRef(stack.length);
  useEffect(() => {
    if (insideTelegram) return;
    if (stack.length > depth.current) history.pushState({ pari: stack.length }, "");
    depth.current = stack.length;
  }, [stack.length]);
  useEffect(() => {
    if (insideTelegram) return;
    const onPop = () => pop();
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);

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
    case "tip":
      screen = <Tip />;
      break;
    case "plus":
      screen = <Plus id={view.id} />;
      break;
    case "stats":
      screen = <StatsPage />;
      break;
  }
  return (
    <I18n.Provider value={i18n}>
      {!insideTelegram && stack.length > 1 && (
        <div class="web-top">
          <button class="web-back" onClick={() => pop()}>
            ‹ {i18n.t("back")}
          </button>
        </div>
      )}
      <div key={stack.length + view.name} class={`nav-${dir}`}>
        {screen}
      </div>
      {!insideTelegram && <ShareSheet />}
    </I18n.Provider>
  );
}

export function App() {
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [failed, setFailed] = useState(false);
  const fallbackLang = pickLang(tg?.initDataUnsafe?.user?.language_code ?? landingLang ?? navigator.language);
  const i18n = useMemo(() => ({ t: makeT(fallbackLang), lang: fallbackLang, locale: LOCALES[fallbackLang] }), []);

  // Outside Telegram: "welcome" (say who you are), "join" (pick your name in an invited kitty) or signed in.
  const [web, setWeb] = useState<"welcome" | "join" | "in">(() => {
    if (insideTelegram) return "in";
    importTokenFromLink();
    return webToken() ? "in" : inviteFromPath() ? "join" : "welcome";
  });

  const load = () => {
    setFailed(false);
    api
      .bootstrap()
      .then(setBoot)
      .catch((e) => {
        // The secret on this device is no longer valid: start over.
        if (!insideTelegram && e instanceof ApiError && e.status === 401) {
          setWebToken(null);
          setWeb(inviteFromPath() ? "join" : "welcome");
        } else setFailed(true);
      });
  };
  // First visit from a browser: the public page, with the form in it. The installed app keeps the plain screen.
  const landing = web === "welcome" && !!landingEntry && !isStandalone();
  useEffect(() => {
    if (!landing) showLanding(false);
    if (web === "in") load();
  }, [web]);

  if (web !== "in") {
    const invite = inviteFromPath();
    return (
      <I18n.Provider value={i18n}>
        {web === "join" && invite ? (
          <WebJoin invite={invite} onDone={() => setWeb("in")} onInvalid={() => (history.replaceState(null, "", "/"), setWeb("welcome"))} />
        ) : landing ? (
          <Landing onDone={() => setWeb("in")} />
        ) : (
          <WebWelcome onDone={() => setWeb("in")} />
        )}
      </I18n.Provider>
    );
  }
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
