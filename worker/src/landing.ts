// The public page at the web address: what Pari is, readable without JavaScript (search engines,
// link previews), with the sign-in form in it. The words are added to the app's own index.html, so
// the same address still opens the Mini App: whoever comes from Telegram, has already signed in on
// this device or opens the installed app never sees the page (see the script in HEAD_SCRIPT).

import { CREDITS } from "../../shared/credits";
import { PLUS_PRICES } from "../../shared/plus";
import { LANGS, type Lang } from "../../shared/types";
import { LANDING } from "./landing-texts";
import { LOGO_PATHS } from "./landing-logo";

const LANG_NAMES: Record<Lang, string> = { it: "Italiano", en: "English", es: "Español", pt: "Português", de: "Deutsch", fr: "Français" };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** English lives at the root, which is also the address for any other language; the others at /it, /es… */
export const landingPath = (lang: Lang) => (lang === "en" ? "/" : `/${lang}`);

/** "auto" for the root (the visitor's language decides), a language for /it, /en…, null for anything else. */
export function landingRoute(pathname: string): Lang | "auto" | null {
  if (pathname === "/") return "auto";
  const code = pathname.slice(1);
  return (LANGS as readonly string[]).includes(code) ? (code as Lang) : null;
}

const alternates = (base: string): [string, string][] => [...LANGS.map((l): [string, string] => [l, base + landingPath(l)]), ["x-default", `${base}/`]];

// Runs before the first paint. Same conditions as App.tsx, which then keeps data-app up to date.
const HEAD_SCRIPT = `(function(){var d=document.documentElement,a=false;try{a=!!(window.Telegram&&Telegram.WebApp&&Telegram.WebApp.initData)||/^#k=/.test(location.hash)||matchMedia("(display-mode: standalone)").matches||navigator.standalone===true||!!localStorage.getItem("pari.web")}catch(e){}if(a)d.setAttribute("data-app","")})()`;

const CSS = `
html[data-app] #landing,html:not([data-app]) #app{display:none}
.lp{--green:#1fa37a;--ink:#12352b;--deep:#06231b;--mint:#e4f4ee;--card:#fff;--text:#12352b;--hint:#5a746b;--sub:#47645b;--bg:#fff;--link:#0b6348;--accent-ink:#0b4f3a;color-scheme:light;background:#fff;color:var(--ink);font:400 18px/1.5 var(--brand-font);overflow-x:clip}
.lp *{box-sizing:border-box}
.lp .in{max-width:1168px;margin:0 auto;padding-inline:24px}
.lp a{color:var(--link)}
.lp :is(a,button,input):focus-visible{outline:3px solid #f7b733;outline-offset:2px}
.lp h1,.lp h2,.lp h3,.lp p,.lp ol{margin:0}
.lp h2{font-size:clamp(34px,4.4vw,50px);line-height:1.05;font-weight:800;letter-spacing:-.025em;text-wrap:balance}
.lp p{text-wrap:pretty}
.lp-hero{background:var(--green)}
.lp-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 24px;padding-top:calc(24px + env(safe-area-inset-top))}
.lp-logo{display:block;width:87px;height:40px}
.lp-top nav{display:flex;gap:24px}
.lp-top nav a{color:var(--deep);font-size:16px;font-weight:600;text-decoration:none;padding:10px 0}
.lp-first{display:flex;flex-wrap:wrap;gap:28px 56px;align-items:flex-end;padding-top:40px}
.lp-say{flex:1 1 480px;min-width:0;padding-bottom:clamp(0px,5.6vw,72px)}
.lp h1{font-size:clamp(44px,6.6vw,78px);line-height:.98;font-weight:900;letter-spacing:-.035em;color:#fff;text-wrap:balance}
.lp-sub{margin-top:22px!important;font-size:21px;line-height:1.45;font-weight:500;color:var(--deep);max-width:30em}
.lp-entry{margin-top:32px;max-width:500px;background:#fff;border-radius:22px;padding:22px;display:flex;flex-direction:column;gap:14px}
.lp-entry label{font-size:17px;font-weight:700}
.lp-name{display:flex;flex-wrap:wrap;gap:10px}
.lp-name input{flex:1 1 190px;min-width:0;height:54px;padding:0 16px;border:2px solid #6f8a81;border-radius:14px;font:500 18px var(--brand-font);color:var(--ink);background:#fff}
.lp-name input::placeholder{color:#5f776e;opacity:1}
.lp-name button{flex:1 0 130px;height:54px;padding:0 16px;border:0;border-radius:14px;background:var(--ink);color:#fff;font:700 18px var(--brand-font);cursor:pointer}
.lp-name button:disabled{opacity:.6}
.lp-entry .lp-note{font-size:15px;line-height:1.45;color:var(--sub)}
.lp-tg{display:flex;align-items:center;justify-content:center;gap:10px;min-height:52px;border-radius:14px;background:var(--mint);color:var(--accent-ink)!important;font-weight:700;text-decoration:none}
.lp-already{min-height:44px;border:0;background:none;color:var(--link);font:600 16px var(--brand-font);text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.lp-entry .err{margin:0}
.lp-entry .section{margin:0;background:#f1f6f4}
.lp-shot{flex:1 1 360px;min-width:0;display:flex;justify-content:center}
.lp-shot>div{width:100%;max-width:420px}
.lp-coin{display:block;width:132px;height:auto;margin:0 0 -14px 17%;transform:rotate(-8deg)}
.lp-crop{position:relative;height:clamp(400px,46vw,540px);overflow:hidden}
.lp-phone{display:block;width:100%;height:auto}
.lp-row{display:flex;flex-wrap:wrap;gap:40px 72px;align-items:center;padding-top:96px}
.lp-row.rev{flex-direction:row-reverse;padding-block:88px 104px}
.lp-row>div:first-child{flex:1 1 300px;min-width:0;display:flex;justify-content:center}
.lp-row>div:first-child img{max-width:370px}
.lp-row>div:last-child{flex:1 1 440px;min-width:0}
.lp-row p{margin-top:14px;font-size:20px;max-width:32em}
.lp-row h2+p{margin-top:18px}
.lp-where{background:var(--mint);padding-block:88px}
.lp-cards{display:flex;flex-wrap:wrap;gap:24px;margin-top:44px}
.lp-cards>div{flex:1 1 400px;min-width:min(100%,280px);background:#fff;border-radius:24px;padding:30px}
.lp-cards h3{display:flex;align-items:center;gap:12px;font-size:26px;font-weight:800;letter-spacing:-.015em}
.lp-cards ol{margin-top:20px;padding-left:24px;display:flex;flex-direction:column;gap:12px}
.lp-both{margin-top:28px!important;font-size:20px;font-weight:600}
.lp-more{display:flex;flex-wrap:wrap;gap:48px 72px;padding-block:96px}
.lp-more>div{flex:1 1 400px;min-width:min(100%,280px)}
.lp-more h2{font-size:clamp(30px,3.4vw,38px);line-height:1.1;letter-spacing:-.02em}
.lp-more p{margin-top:16px}
.lp-foot{background:var(--ink);color:#fff;font-size:16px}
.lp-foot .in{display:flex;flex-wrap:wrap;gap:20px 48px;justify-content:space-between;padding-block:44px calc(44px + env(safe-area-inset-bottom))}
.lp-foot .in>div{flex:1 1 420px;min-width:0}
.lp-foot a{color:#fff;display:inline-block;padding:10px 0}
.lp-by{font-weight:600}
.lp-by a{color:#ffcb4f;padding:0}
.lp-na{margin-top:8px!important;font-size:14px;color:#bfd6cd}
.lp-foot nav{display:flex;flex-wrap:wrap;gap:0 22px;align-items:flex-start}
.lp-foot nav.lp-langs{flex:1 0 100%}
.lp-langs a[aria-current]{font-weight:700;text-decoration:none}
@media(max-width:480px){.lp-first{padding-top:32px}.lp-row{padding-top:72px}.lp-row.rev{padding-block:72px}.lp-where,.lp-more{padding-block:72px}.lp-cards>div{padding:24px}}
`.trim();

function body(lang: Lang, bot: string): string {
  const x = LANDING[lang];
  const tg = `https://t.me/${esc(bot)}`;
  const withBot = (s: string) => s.replace("{bot}", esc(bot));
  const shot = (name: "group" | "expense" | "settle") => `<img class="lp-phone" src="/landing/${lang}/${name}.webp" width="1120" height="1562" loading="lazy" alt="${esc(x.alt[name])}">`;
  const list = (items: string[]) => `<ol>${items.map((i) => `<li>${withBot(i)}</li>`).join("")}</ol>`;
  const github = `<a href="${CREDITS.source}">GitHub</a>`;
  // #landing-entry is taken over by web/src/screens/LandingEntry.tsx: keep the two alike.
  return `<div id="landing" class="lp" data-lang="${lang}">
<main><div class="lp-hero">
<header class="lp-top in"><svg class="lp-logo" viewBox="30 30 252 116" role="img" aria-label="Pari">${LOGO_PATHS}</svg>
<nav><a href="#how">${x.how}</a><a href="${CREDITS.source}">${x.code}</a></nav></header>
<div class="lp-first in">
<div class="lp-say"><h1>${x.h1}</h1><p class="lp-sub">${x.sub}</p>
<div id="landing-entry" class="lp-entry"><label for="web-name">${x.name}</label><div class="lp-name"><input id="web-name" maxlength="40" autocomplete="given-name" placeholder="${esc(x.namePh)}"><button type="button">${x.start}</button></div><p class="lp-note">${x.note}</p><a class="lp-tg" href="${tg}"><img src="/brands/telegram.svg" width="26" height="26" alt="">${x.openTelegram}</a><button type="button" class="lp-already">${x.already}</button></div>
</div>
<div class="lp-shot"><div><img class="lp-coin" src="/landing/coin.svg" width="440" height="460" alt="" loading="lazy"><div class="lp-crop">${shot("group")}</div></div></div>
</div></div>
<section id="how" class="lp-row in"><div>${shot("expense")}</div><div><h2>${x.addH}</h2>${x.addP.map((p) => `<p>${p}</p>`).join("")}</div></section>
<section class="lp-row rev in"><div>${shot("settle")}</div><div><h2>${x.settleH}</h2>${x.settleP.map((p) => `<p>${p}</p>`).join("")}</div></section>
<section class="lp-where"><div class="in"><h2>${x.whereH}</h2><div class="lp-cards">
<div><h3><img src="/brands/telegram.svg" width="36" height="36" alt="" loading="lazy">Telegram</h3>${list(x.telegram)}</div>
<div><h3><img src="/brands/whatsapp.svg" width="36" height="36" alt="" loading="lazy">WhatsApp</h3>${list(x.whatsapp)}</div>
</div><p class="lp-both">${x.both}</p></div></section>
<section class="lp-more in"><div><h2>${x.freeH}</h2><p>${x.freeP.replace("{github}", github)}</p></div>
<div><h2>${x.plusH}</h2><p>${x.plusP.replace("{month}", String(PLUS_PRICES.month)).replace("{forever}", String(PLUS_PRICES.forever))}</p></div></section></main>
<footer class="lp-foot"><div class="in"><div><p class="lp-by">Pari · ${x.by} <a href="${CREDITS.url}">${CREDITS.author}</a></p><p class="lp-na">${x.notAffiliated}</p></div>
<nav><a href="https://emanueletech.com/">emanueletech.com</a><a href="${CREDITS.github}">GitHub</a><a href="https://emanueletech.com/${lang === "it" ? "sostenitori" : "supporters"}">${x.supporters}</a></nav>
<nav class="lp-langs" aria-label="${x.languages}">${LANGS.map((l) => `<a href="/${l}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="page"' : ""}>${LANG_NAMES[l]}</a>`).join("")}</nav>
</div></footer></div>`;
}

/** The app's index.html with the page's words, title and links for search engines in it. */
export function landingPage(index: string, o: { lang: Lang; base: string; bot: string }): string {
  const x = LANDING[o.lang];
  const url = o.base + landingPath(o.lang);
  const head = [
    `<link rel="canonical" href="${esc(url)}">`,
    ...alternates(o.base).map(([l, href]) => `<link rel="alternate" hreflang="${l}" href="${esc(href)}">`),
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="Pari">`,
    `<meta property="og:title" content="${esc(x.title)}">`,
    `<meta property="og:description" content="${esc(x.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(o.base)}/brand/banner.jpg">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<style>${CSS}</style>`,
    `<script>${HEAD_SCRIPT}</script>`,
  ].join("\n");
  // Functions as replacements: the words may hold "$".
  return index
    .replace(/<html[^>]*>/, () => `<html lang="${o.lang}">`)
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(x.title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${esc(x.description)}">`)
    .replace("</head>", () => `${head}\n</head>`)
    .replace(/<body[^>]*>/, (tag) => `${tag}\n${body(o.lang, o.bot)}`);
}

export const robotsTxt = (base: string) => `User-agent: *\nDisallow: /api/\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`;

export function sitemapXml(base: string): string {
  const links = alternates(base)
    .map(([l, href]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(href)}"/>`)
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${LANGS.map((l) => `<url><loc>${esc(base + landingPath(l))}</loc>${links}</url>`).join("\n")}
</urlset>
`;
}
