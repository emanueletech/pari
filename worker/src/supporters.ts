// Public supporters list: an SVG card and the JSON read by the shared page on emanueletech.com.
// Only people who said yes are named; amounts are never shown.

import { LANGS, type Lang } from "../../shared/types";
import type { Tier } from "./service";

const GREEN = "#1FA37A";
const GOLD = "#F7B733";
const SOFT = "#d9f3ea";
const W = 720;

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");


/** Lays names out in rows that fit the card, estimating width from length. */
function rows(names: string[], size: number, maxWidth: number): string[][] {
  const out: string[][] = [];
  let line: string[] = [];
  let width = 0;
  for (const n of names) {
    const w = n.length * size * 0.58 + 36;
    if (line.length && width + w > maxWidth) {
      out.push(line);
      line = [];
      width = 0;
    }
    line.push(n);
    width += w;
  }
  if (line.length) out.push(line);
  return out;
}

type SvgText = { title: string; sub: string; diamond: string; gold: string; empty: string; others: (n: number) => string };

// The README card is bilingual (the README is too); the page uses the visitor's language.
const SVG_TEXT: Record<Lang | "bilingual", SvgText> = {
  bilingual: { title: "Sostenitori di Pari ✨", sub: "Supporters · grazie a chi offre un caffè: Pari resta gratis per tutti.", diamond: "💎 DIAMANTE · DIAMOND", gold: "🌟 ORO · GOLD", empty: "Ancora nessuno · No one yet: offri tu il primo caffè ☕", others: (n) => `⭐ e altri ${n} sostenitori · and ${n} more` },
  it: { title: "Sostenitori di Pari ✨", sub: "Grazie a chi offre un caffè: Pari resta gratis per tutti.", diamond: "💎 DIAMANTE", gold: "🌟 ORO", empty: "Ancora nessuno: offri tu il primo caffè ☕", others: (n) => `⭐ e altri ${n} sostenitori` },
  en: { title: "Pari supporters ✨", sub: "Thanks to everyone who buys a coffee: Pari stays free for all.", diamond: "💎 DIAMOND", gold: "🌟 GOLD", empty: "No one yet: buy the first coffee ☕", others: (n) => `⭐ and ${n} more supporters` },
  es: { title: "Mecenas de Pari ✨", sub: "Gracias a quien invita un café: Pari sigue gratis para todos.", diamond: "💎 DIAMANTE", gold: "🌟 ORO", empty: "Todavía nadie: invita tú el primer café ☕", others: (n) => `⭐ y ${n} mecenas más` },
  pt: { title: "Apoiadores do Pari ✨", sub: "Obrigado a quem paga um café: o Pari continua grátis para todos.", diamond: "💎 DIAMANTE", gold: "🌟 OURO", empty: "Ninguém ainda: pague você o primeiro café ☕", others: (n) => `⭐ e mais ${n} apoiadores` },
  de: { title: "Unterstützer von Pari ✨", sub: "Danke an alle, die einen Kaffee spendieren: Pari bleibt für alle kostenlos.", diamond: "💎 DIAMANT", gold: "🌟 GOLD", empty: "Noch niemand: spendier du den ersten Kaffee ☕", others: (n) => `⭐ und ${n} weitere Unterstützer` },
  fr: { title: "Les soutiens de Pari ✨", sub: "Merci à ceux qui offrent un café : Pari reste gratuit pour tous.", diamond: "💎 DIAMANT", gold: "🌟 OR", empty: "Personne encore : offre le premier café ☕", others: (n) => `⭐ et ${n} autres soutiens` },
};

export function supportersSvg(list: { tier: Tier; name: string | null }[], lang: Lang | "bilingual" = "bilingual"): string {
  const tx = SVG_TEXT[lang];
  const parts: string[] = [];
  let y = 58;
  parts.push(`<text x="36" y="${y}" fill="#fff" font-size="30" font-weight="800">${xml(tx.title)}</text>`);
  y += 28;
  parts.push(`<text x="36" y="${y}" fill="${SOFT}" font-size="16">${xml(tx.sub)}</text>`);
  y += 18;

  const tiers: { tier: Tier; label: string }[] = [
    { tier: "diamond", label: tx.diamond },
    { tier: "gold", label: tx.gold },
  ];
  for (const { tier, label } of tiers) {
    const names = list.filter((s) => s.tier === tier && s.name).map((s) => s.name!);
    if (!names.length) continue;
    const size = tier === "diamond" ? 20 : 18;
    y += 26;
    parts.push(`<text x="36" y="${y}" fill="${GOLD}" font-size="15" font-weight="800" letter-spacing="1">${xml(label)}</text>`);
    for (const line of rows(names, size, W - 72)) {
      y += size + 12;
      let x = 36;
      for (const n of line) {
        parts.push(`<text x="${x}" y="${y}" fill="#fff" font-size="${size}" font-weight="700">${xml(n)}</text>`);
        x += n.length * size * 0.58 + 36;
      }
    }
    y += 4;
  }

  const others = list.filter((s) => s.tier === "star" || !s.name).length;
  y += 34;
  const foot = list.length === 0 ? `${tx.empty} · pari.emanueletech.com` : others ? `${tx.others(others)} · pari.emanueletech.com` : "pari.emanueletech.com";
  parts.push(`<text x="36" y="${y}" fill="${SOFT}" font-size="15">${xml(foot)}</text>`);
  const h = y + 30;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" font-family="Figtree, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" role="img" aria-label="${xml(tx.title)}">
<rect width="${W}" height="${h}" rx="24" fill="${GREEN}"/>
${parts.join("\n")}
</svg>`;
}

/** Language of the page: ?lang= first, then the browser's languages, then the address used. */
export function pageLang(url: URL, acceptLanguage: string | null): Lang {
  const asked = url.searchParams.get("lang");
  if (asked && (LANGS as readonly string[]).includes(asked)) return asked as Lang;
  for (const part of (acceptLanguage ?? "").split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if ((LANGS as readonly string[]).includes(code)) return code as Lang;
  }
  return url.pathname === "/sostenitori" ? "it" : "en";
}
