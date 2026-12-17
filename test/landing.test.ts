import { beforeEach, describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import type { Env } from "../worker/src/env";
import worker from "../worker/src/index";
import { LANDING } from "../worker/src/landing-texts";
import { LANGS } from "../shared/types";
import { DICTS } from "../web/src/i18n";

const INDEX = readFileSync("index.html", "utf8");
let env: Env;

beforeEach(() => {
  // Like Cloudflare's assets with "single-page-application": unknown addresses get index.html.
  const ASSETS = { fetch: async () => new Response(INDEX, { headers: { "content-type": "text/html", etag: '"x"' } }) } as unknown as Fetcher;
  env = { ASSETS, BOT_TOKEN: "1:T", APP_URL: "https://pari.test", BOT_USERNAME: "PariCassaBot" } as Env;
});

const get = (path: string, headers: Record<string, string> = {}, method = "GET") =>
  worker.fetch(new Request(`https://pari.test${path}`, { method, headers, redirect: "manual" }), env, {} as ExecutionContext);
const canonical = (html: string) => html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];

describe("public page", () => {
  it("has the words in the HTML, in every language, with one address each", async () => {
    for (const lang of LANGS) {
      const res = await get(`/${lang}`);
      const html = await res.text();
      expect(res.headers.get("x-robots-tag")).toBeNull();
      expect(html).toContain(`<html lang="${lang}">`);
      expect(html).toContain(`<h1>${LANDING[lang].h1}</h1>`);
      expect(html.match(/<title>/g)).toHaveLength(1);
      expect(html.match(/name="description"/g)).toHaveLength(1);
      expect(canonical(html)).toBe(lang === "en" ? "https://pari.test/" : `https://pari.test/${lang}`);
      expect(html.match(/hreflang="x-default"/g)).toHaveLength(1);
      expect(html).not.toMatch(/\{(bot|github|month|forever)\}/);
      expect(html).toContain('<div id="app"></div>');
    }
  });

  it("speaks the visitor's language at the root, English to search engines", async () => {
    const bot = await (await get("/")).text();
    expect(canonical(bot)).toBe("https://pari.test/");
    expect(bot).toContain(LANDING.en.h1);
    const res = await get("/", { "accept-language": "it-IT,it;q=0.9" });
    expect(res.headers.get("vary")).toBe("accept-language");
    expect(canonical(await res.text())).toBe("https://pari.test/it");
  });

  it("keeps the author's credits (NOTICE) and the form in step with the app", async () => {
    for (const lang of LANGS) {
      const html = await (await get(`/${lang}`)).text();
      expect(html).toContain("https://www.instagram.com/emanuele_tech");
      expect(html).toContain("https://github.com/emanueletech");
      expect(LANDING[lang].name).toBe(DICTS[lang].webYourName);
      expect(LANDING[lang].namePh).toBe(DICTS[lang].webNamePh);
      expect(LANDING[lang].start).toBe(DICTS[lang].webStart);
      for (const [, src] of html.matchAll(/<img[^>]* src="([^"]+)"/g)) expect(existsSync(`web/public${src}`), src).toBe(true);
    }
  });

  it("leaves invite links and unknown addresses to the app, out of search engines", async () => {
    for (const path of ["/c/abcdef12", "/nothing"]) {
      const res = await get(path);
      expect(res.headers.get("x-robots-tag")).toBe("noindex");
      expect(await res.text()).not.toContain('id="landing"');
    }
  });

  it("serves robots.txt, the sitemap, HEAD and tidy addresses", async () => {
    expect(await (await get("/robots.txt")).text()).toContain("Sitemap: https://pari.test/sitemap.xml");
    const map = await (await get("/sitemap.xml")).text();
    expect(map.match(/<loc>/g)).toHaveLength(LANGS.length);
    expect(map).toContain("<loc>https://pari.test/it</loc>");
    expect(await (await get("/it", {}, "HEAD")).text()).toBe("");
    const slash = await get("/it/");
    expect(slash.status).toBe(301);
    expect(slash.headers.get("location")).toBe("https://pari.test/it");
  });
});
