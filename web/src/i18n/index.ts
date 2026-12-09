import { createContext } from "preact";
import { useContext } from "preact/hooks";
import type { Lang } from "../../../shared/types";
import { de } from "./de";
import { en, type Dict } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { it } from "./it";
import { pt } from "./pt";

export const DICTS: Record<Lang, Dict> = { it, en, es, pt, de, fr };
export const LANG_NAMES: Record<Lang, string> = { it: "Italiano", en: "English", es: "Español", pt: "Português", de: "Deutsch", fr: "Français" };
export const LOCALES: Record<Lang, string> = { it: "it-IT", en: "en-GB", es: "es-ES", pt: "pt-BR", de: "de-DE", fr: "fr-FR" };

export type Key = keyof Dict;
export type T = (key: Key, vars?: Record<string, string | number>) => string;

export function makeT(lang: Lang): T {
  const d = DICTS[lang] ?? en;
  return (key, vars) => {
    let s = (d[key] ?? en[key] ?? key) as string;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
}

export const I18n = createContext<{ t: T; lang: Lang; locale: string }>({ t: makeT("en"), lang: "en", locale: "en-GB" });
export const useI18n = () => useContext(I18n);
