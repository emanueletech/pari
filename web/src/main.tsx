import "@fontsource-variable/figtree";
import { render } from "preact";
import { App } from "./App";
import "./styles.css";
import { insideTelegram, setupTelegram, tg } from "./tg";

const darkQuery = matchMedia("(prefers-color-scheme: dark)");

function applyScheme() {
  // In Telegram follow its theme; in a browser follow the phone's.
  const dark = insideTelegram ? tg?.colorScheme === "dark" : darkQuery.matches;
  document.documentElement.dataset.scheme = dark ? "dark" : "light";
}

setupTelegram();
applyScheme();
tg?.onEvent?.("themeChanged", applyScheme);
if (!insideTelegram) darkQuery.addEventListener?.("change", applyScheme);

render(<App />, document.getElementById("app")!);
