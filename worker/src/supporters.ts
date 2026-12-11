// Public supporters list: an SVG card (embedded in the README, so it updates without commits)
// and a small page. Only people who said yes are named; amounts are never shown.

import type { Tier } from "./service";

const GREEN = "#1FA37A";
const GOLD = "#F7B733";
const SOFT = "#d9f3ea";
const W = 720;

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const TIERS: { tier: Tier; label: string }[] = [
  { tier: "diamond", label: "💎 DIAMANTE · DIAMOND" },
  { tier: "gold", label: "🌟 ORO · GOLD" },
];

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

export function supportersSvg(list: { tier: Tier; name: string | null }[]): string {
  const parts: string[] = [];
  let y = 58;
  parts.push(`<text x="36" y="${y}" fill="#fff" font-size="30" font-weight="800">Sostenitori di Pari ✨</text>`);
  y += 28;
  parts.push(`<text x="36" y="${y}" fill="${SOFT}" font-size="16">Supporters · grazie a chi offre un caffè: Pari resta gratis per tutti.</text>`);
  y += 18;

  for (const { tier, label } of TIERS) {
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
  const foot = list.length === 0 ? "Ancora nessuno: offri tu il primo caffè ☕ · pari.printzone3d.com" : others ? `⭐ e altri ${others} sostenitori · pari.printzone3d.com` : "pari.printzone3d.com";
  parts.push(`<text x="36" y="${y}" fill="${SOFT}" font-size="15">${xml(foot)}</text>`);
  const h = y + 30;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" font-family="Figtree, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" role="img" aria-label="Sostenitori di Pari">
<rect width="${W}" height="${h}" rx="24" fill="${GREEN}"/>
${parts.join("\n")}
</svg>`;
}

export function supportersPage(svg: string, botUsername: string): string {
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sostenitori di Pari</title><link rel="icon" href="/favicon.svg">
<style>body{margin:0;font-family:-apple-system,system-ui,sans-serif;background:#f2f4f3;color:#14211c;display:grid;place-items:center;min-height:100vh}
main{max-width:760px;padding:24px}svg{width:100%;height:auto}p{line-height:1.5}a{color:#0d7a59;font-weight:600}</style></head>
<body><main>${svg}
<p>Pari è gratis per tutti. Chi lo trova utile può offrire un caffè in Stelle di Telegram da <b>Impostazioni → Offri un caffè a Pari</b>, oppure attivare Pari Plus su una cassa. Compare qui solo chi lo ha scelto, e gli importi non vengono mai mostrati.</p>
<p><a href="https://t.me/${xml(botUsername)}">Apri @${xml(botUsername)}</a> · <a href="https://github.com/emanueletech/pari">Codice sorgente</a></p>
</main></body></html>`;
}
