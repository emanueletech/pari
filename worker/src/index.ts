// Pari Worker: serves the Mini App, its API, the bot webhook and the daily job.
import { handleApi, labelEmoji, withEmoji } from "./api";
import { webhookSecret } from "./auth";
import { configureBot, handleUpdate, money, notifyGroup, openKeyboard } from "./bot";
import type { Env } from "./env";
import { migrate } from "./schema";
import { Service, today } from "./service";
import { Bot, escapeHtml } from "./telegram";
import { pageLang, supportersSvg } from "./supporters";
import { TEXTS } from "./texts";
import { landingPage, landingRoute, robotsTxt, sitemapXml } from "./landing";

const SECURITY_HEADERS: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
};

export default {
  async fetch(req: Request, rawEnv: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    // Old links and clients that cached the workers.dev address land on the real domain.
    // Browsers keep the #fragment across redirects, so Telegram's launch data survives.
    if (rawEnv.APP_URL && url.hostname.endsWith(".workers.dev")) {
      return Response.redirect(rawEnv.APP_URL + url.pathname + url.search, 308);
    }
    // The Mini App lives wherever this Worker is served (workers.dev or a custom domain).
    const env: Env = { ...rawEnv, APP_URL: rawEnv.APP_URL || url.origin };
    const path = url.pathname;

    // The supporters page is shared with Carica Qui: emanueletech.com/sostenitori (Italian) or /supporters.
    if (path === "/sostenitori" || path === "/supporters") {
      const it = pageLang(url, req.headers.get("accept-language")) === "it";
      return Response.redirect(`https://emanueletech.com/${it ? "sostenitori" : "supporters"}`, 302);
    }
    // Public supporters list (only people who said yes; no amounts): an SVG card and the JSON read by the shared page.
    if (path === "/supporters.svg" || path === "/supporters.json") {
      await migrate(env.DB);
      const list = await new Service(env.DB).supporters();
      if (path === "/supporters.json") {
        const listed = list.filter((s) => s.name).map((s) => ({ name: s.name, tier: s.tier }));
        return new Response(JSON.stringify({ listed, others: list.length - listed.length }), {
          headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=600", "access-control-allow-origin": "*", ...SECURITY_HEADERS },
        });
      }
      const svg = supportersSvg(list);
      return new Response(svg, { headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=3600", ...SECURITY_HEADERS } });
    }

    if (path.startsWith("/api/") || path === "/tg/webhook" || path === "/setup" || path === "/health") {
      if (!env.BOT_TOKEN) return new Response("BOT_TOKEN secret is missing", { status: 503 });
      await migrate(env.DB);
      const svc = new Service(env.DB);
      const bot = new Bot(env.BOT_TOKEN);

      if (path === "/health") return new Response("ok");

      if (path === "/tg/webhook" && req.method === "POST") {
        if (req.headers.get("x-telegram-bot-api-secret-token") !== (await webhookSecret(env.BOT_TOKEN))) {
          return new Response("forbidden", { status: 403 });
        }
        const update = await req.json();
        // Answer Telegram at once; do the work in the background.
        ctx.waitUntil(handleUpdate(env, bot, svc, update as never).catch((e) => console.error("update", e)));
        return new Response("ok");
      }

      if (path === "/setup") {
        // Idempotent: anyone calling it just re-applies the same configuration.
        try {
          let avatar: Blob | undefined;
          if (url.searchParams.has("photo")) {
            const r = await env.ASSETS.fetch(new Request(new URL("/brand/mascot.jpg", url.origin)));
            if (r.ok) avatar = await r.blob();
          }
          const done = await configureBot(env, bot, avatar);
          return new Response(`Pari configured: ${done.join(", ")}`);
        } catch (e) {
          return new Response(`Setup failed: ${(e as Error).message}`, { status: 500 });
        }
      }

      return handleApi(req, env, svc, bot);
    }

    if (path === "/robots.txt") return new Response(robotsTxt(env.APP_URL), { headers: { "content-type": "text/plain; charset=utf-8", ...SECURITY_HEADERS } });
    if (path === "/sitemap.xml") return new Response(sitemapXml(env.APP_URL), { headers: { "content-type": "application/xml; charset=utf-8", ...SECURITY_HEADERS } });

    // The public page, in the language of the address or of the visitor.
    if (path.length > 1 && path.endsWith("/") && landingRoute(path.slice(0, -1))) return Response.redirect(url.origin + path.slice(0, -1) + url.search, 301);
    const route = landingRoute(path);
    if (route && (req.method === "GET" || req.method === "HEAD")) {
      const index = await env.ASSETS.fetch(new Request(new URL("/", url.origin)));
      if (index.ok) {
        const lang = route === "auto" ? pageLang(url, req.headers.get("accept-language")) : route;
        const html = landingPage(await index.text(), { lang, base: env.APP_URL, bot: env.BOT_USERNAME });
        return new Response(req.method === "HEAD" ? null : html, {
          headers: { "content-type": "text/html; charset=utf-8", "content-language": lang, "cache-control": "no-cache", vary: "accept-language", ...SECURITY_HEADERS },
        });
      }
    }

    const res = await env.ASSETS.fetch(req);
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
    // Invite links (/c/…) and unknown addresses open the app: they are not pages for search engines.
    if (out.headers.get("content-type")?.startsWith("text/html")) out.headers.set("x-robots-tag", "noindex");
    return out;
  },

  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    if (!env.BOT_TOKEN) return;
    await migrate(env.DB);
    const svc = new Service(env.DB);
    const bot = new Bot(env.BOT_TOKEN);
    ctx.waitUntil(runDaily(env, svc, bot));
  },
};

/** Creates due recurring expenses and tells each person their share. */
export async function runDaily(env: Env, svc: Service, bot: Bot): Promise<number> {
  let created = 0;
  // Loop so that a missed month (e.g. after downtime) is caught up one step at a time.
  for (let round = 0; round < 3; round++) {
    const due = await svc.dueRecurring(today());
    if (!due.length) break;
    for (const r of due) {
      const res = await svc.runRecurring(r);
      if (!res) continue;
      created++;
      if (res.createdBy) {
        const st = await svc.groupState(res.groupId, res.createdBy);
        const title = escapeHtml(r.title as string);
        if (st.myMemberId) await notifyGroup(env, bot, svc, st, (t, fmt) => withEmoji(t.noticeRecurring(title, fmt(r.amount as number), res.shares.length), labelEmoji(st, (r.category as string) ?? null))).catch(() => false);
      }
      for (const s of res.shares) {
        const who = await svc.memberUser(res.groupId, s.member);
        if (!who?.userId || !who.canDm) continue;
        const st = await svc.groupState(res.groupId, who.userId);
        const lang = who.lang;
        await bot
          .tryMessage(
            who.userId,
            TEXTS[lang].recurringDm(escapeHtml(st.name), escapeHtml(r.title as string), money(r.amount as number, st.currency, lang), money(s.amount, st.currency, lang)),
            openKeyboard(env, lang, st.invite),
          )
          .catch(() => false);
      }
    }
  }
  return created;
}
