// Bot side: webhook updates, self-configuration and messages sent on behalf of the app.
import { formatMoney } from "../../shared/money";
import { LANGS, pickLang, type GroupState, type Lang } from "../../shared/types";
import { webhookSecret } from "./auth";
import type { Env } from "./env";
import type { Service } from "./service";
import { Bot, escapeHtml } from "./telegram";
import { LOCALES, TEXTS } from "./texts";

export function openLink(env: Env, startParam = "open"): string {
  return `https://t.me/${env.BOT_USERNAME}?startapp=${startParam}`;
}

export function money(cents: number, currency: string, lang: Lang): string {
  return formatMoney(cents, currency, LOCALES[lang]);
}

/** Idempotent: webhook, commands, descriptions and menu button for every language. */
export async function configureBot(env: Env, bot: Bot, avatar?: Blob): Promise<string[]> {
  const done: string[] = [];
  const url = `${env.APP_URL}/tg/webhook`;
  await bot.call("setWebhook", {
    url,
    secret_token: await webhookSecret(env.BOT_TOKEN),
    allowed_updates: ["message", "inline_query"],
    drop_pending_updates: false,
  });
  done.push("webhook");
  for (const lang of [null, ...LANGS]) {
    const t = TEXTS[lang ?? "en"];
    const language_code = lang ?? undefined;
    await bot.call("setMyShortDescription", { short_description: t.shortDescription, language_code });
    await bot.call("setMyDescription", { description: t.description, language_code });
    await bot.call("setMyCommands", { commands: [{ command: "start", description: t.cmdStart }], scope: { type: "all_private_chats" }, language_code });
    await bot.call("setMyCommands", { commands: [{ command: "pari", description: t.cmdPari }], scope: { type: "all_group_chats" }, language_code });
  }
  done.push("texts");
  await bot.call("setChatMenuButton", { menu_button: { type: "web_app", text: "Pari", web_app: { url: env.APP_URL } } });
  done.push("menu");
  const me = avatar ? await bot.call<{ id: number }>("getMe") : null;
  const photos = me ? await bot.call<{ total_count: number }>("getUserProfilePhotos", { user_id: me.id, limit: 1 }) : null;
  if (avatar && photos?.total_count === 0) {
    // Only when the bot has no photo yet, so this public endpoint can't be used to stack photos.
    // The mascot, served by this Worker, becomes the bot's profile photo.
    const form = new FormData();
    form.append("photo", JSON.stringify({ type: "static", photo: "attach://mascot" }));
    form.append("mascot", new Blob([await avatar.arrayBuffer()], { type: "image/jpeg" }), "mascot.jpg");
    await bot.upload("setMyProfilePhoto", form);
    done.push("photo");
  }
  return done;
}

interface Update {
  message?: {
    chat: { id: number; type: string };
    from?: { id: number; first_name: string; language_code?: string };
    text?: string;
  };
  inline_query?: {
    id: string;
    from: { id: number; first_name: string; language_code?: string };
    query: string;
    chat_type?: string;
  };
}

export async function handleUpdate(env: Env, bot: Bot, svc: Service, update: Update): Promise<void> {
  if (update.message?.text) {
    const m = update.message;
    const lang = pickLang(m.from?.language_code);
    const t = TEXTS[lang];
    const cmd = m.text!.trim().split(/\s+/)[0].toLowerCase().replace(`@${env.BOT_USERNAME.toLowerCase()}`, "");
    if (m.chat.type === "private" && cmd === "/start") {
      await bot.tryMessage(m.chat.id, t.welcome(escapeHtml(m.from?.first_name ?? "")), {
        reply_markup: { inline_keyboard: [[{ text: t.openButton, web_app: { url: env.APP_URL } }]] },
      });
    } else if (m.chat.type !== "private" && (cmd === "/pari" || cmd === "/start")) {
      await bot.tryMessage(m.chat.id, t.openInChat, {
        reply_markup: { inline_keyboard: [[{ text: t.openButton, url: openLink(env) }]] },
      });
    }
    return;
  }

  if (update.inline_query) {
    const q = update.inline_query;
    const lang = pickLang(q.from.language_code);
    const t = TEXTS[lang];
    const results: unknown[] = [
      {
        type: "article",
        id: "open",
        title: t.inlineTitle,
        description: t.inlineDescription,
        thumbnail_url: `${env.APP_URL}/icon-192.png`,
        input_message_content: { message_text: t.openInChat, parse_mode: "HTML" },
        reply_markup: { inline_keyboard: [[{ text: t.openButton, url: openLink(env) }]] },
      },
    ];
    // Also offer the user's own kitties, so they can drop an invite into any chat.
    try {
      const groups = await svc.myGroups(q.from.id);
      const filter = q.query.trim().toLowerCase();
      for (const g of groups.filter((g) => !filter || g.name.toLowerCase().includes(filter)).slice(0, 10)) {
        const st = await svc.groupState(g.id, q.from.id);
        results.push({
          type: "article",
          id: `g_${g.id}`.slice(0, 64),
          title: g.name,
          description: t.inlineDescription,
          thumbnail_url: `${env.APP_URL}/icon-192.png`,
          input_message_content: { message_text: t.inviteCard(escapeHtml(g.name)), parse_mode: "HTML" },
          reply_markup: { inline_keyboard: [[{ text: t.openButton, url: openLink(env, `g_${st.invite}`) }]] },
        });
      }
    } catch {
      // Unknown user: only the generic result.
    }
    await bot.call("answerInlineQuery", { inline_query_id: q.id, results, cache_time: 0, is_personal: true });
  }
}

// ---------- share cards (prepared inline messages for WebApp.shareMessage) ----------

export type ShareKind = "invite" | "summary" | "remind" | "expense";

export function buildCard(
  env: Env,
  st: GroupState,
  lang: Lang,
  kind: ShareKind,
  opts: { member?: string; expense?: string; who?: string },
): string {
  const t = TEXTS[lang];
  const name = (id: string) => escapeHtml(st.members.find((m) => m.id === id)?.name ?? "?");
  const fmt = (c: number) => money(c, st.currency, lang);
  const group = escapeHtml(st.name);
  switch (kind) {
    case "invite":
      return t.inviteCard(group);
    case "summary": {
      const lines = st.plan.length ? st.plan.map((p) => `• ${name(p.from)} → ${name(p.to)}: <b>${fmt(p.amount)}</b>`) : [t.allEven];
      return t.summaryCard(group, fmt(st.stats.groupMonth), lines);
    }
    case "remind": {
      const debts = st.plan.filter((p) => p.from === opts.member);
      if (!debts.length) throw new Error("nothing_owed");
      const total = debts.reduce((s, p) => s + p.amount, 0);
      const to = debts.map((p) => name(p.to)).join(", ");
      return t.remindCard(name(opts.member!), fmt(total), to);
    }
    case "expense": {
      const e = st.expenses.find((x) => x.id === opts.expense);
      if (!e) throw new Error("expense");
      return t.expenseCard(escapeHtml(opts.who ?? ""), escapeHtml(e.title), fmt(e.amount), e.shares.length);
    }
  }
}

export async function prepareShare(env: Env, bot: Bot, userId: number, lang: Lang, st: GroupState, text: string): Promise<string> {
  const t = TEXTS[lang];
  const res = await bot.call<{ id: string }>("savePreparedInlineMessage", {
    user_id: userId,
    result: {
      type: "article",
      id: crypto.randomUUID().slice(0, 32),
      title: st.name,
      input_message_content: { message_text: text, parse_mode: "HTML" },
      reply_markup: { inline_keyboard: [[{ text: t.openButton, url: openLink(env, `g_${st.invite}`) }]] },
    },
    allow_user_chats: true,
    allow_group_chats: true,
    allow_bot_chats: false,
    allow_channel_chats: false,
  });
  return res.id;
}

export function openKeyboard(env: Env, lang: Lang, invite: string) {
  return { reply_markup: { inline_keyboard: [[{ text: TEXTS[lang].openButton, url: openLink(env, `g_${invite}`) }]] } };
}
