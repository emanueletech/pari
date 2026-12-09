import "@fontsource-variable/figtree";
import { render } from "preact";
import { App } from "./App";
import "./styles.css";
import { setupTelegram, tg } from "./tg";

function applyScheme() {
  document.documentElement.dataset.scheme = tg?.colorScheme === "dark" ? "dark" : "light";
}

setupTelegram();
applyScheme();
tg?.onEvent?.("themeChanged", applyScheme);

render(<App />, document.getElementById("app")!);
