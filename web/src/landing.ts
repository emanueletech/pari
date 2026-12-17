// The public page the Worker adds around the app (worker/src/landing.ts), seen from the app.
// It is there only at the root and at /it, /en…: not on invite links, nor with `npm run dev`.
import { pickLang, type Lang } from "../../shared/types";

const page = document.getElementById("landing");
const text = (selector: string) => page?.querySelector(selector)?.textContent ?? "";

export const landingLang: Lang | null = page?.dataset.lang ? pickLang(page.dataset.lang) : null;
export const landingEntry = document.getElementById("landing-entry");
/** The words the Worker wrote in the form, read before the app takes it over. */
export const landingTexts = { note: text(".lp-note"), openTelegram: text(".lp-tg"), already: text(".lp-already") };

/** Switches the address between the page and the app. */
export function showLanding(on: boolean): void {
  if (!page) return;
  document.documentElement.toggleAttribute("data-app", !on);
  if (on) return;
  document.title = "Pari";
  // Inside the app the language is the person's own: leave /it, /en… behind.
  if (location.pathname !== "/") history.replaceState(history.state, "", "/");
}
