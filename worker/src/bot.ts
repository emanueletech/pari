// Bot side: webhook updates, self-configuration and messages sent on behalf of the app.
import { plusInvoice } from "./plus";
import { formatMoney } from "../../shared/money";
import { LANGS, pickLang, type GroupState, type Lang } from "../../shared/types";
import { webhookSecret } from "./auth";
import type { Env } from "./env";
import type { ChatRef, Service } from "./service";
import { Bot, escapeHtml, TelegramError } from "./telegram";
import { LOCALES, TEXTS, type BotTexts } from "./texts";
import { CREDITS } from "../../shared/credits";
import { TUTORIAL, TUTORIAL_STEPS } from "../../shared/tutorial";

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
    allowed_updates: ["message", "inline_query", "my_chat_member", "pre_checkout_query", "callback_query"],
    drop_pending_updates: false,
  });
  done.push("webhook");
  for (const lang of [null, ...LANGS]) {
    const t = TEXTS[lang ?? "en"];
    const language_code = lang ?? undefined;
    await bot.call("setMyShortDescription", { short_description: t.shortDescription, language_code });
    await bot.call("setMyDescription", { description: t.description, language_code });
    const help = { command: lang === "it" ? "aiuto" : "help", description: TUTORIAL[lang ?? "en"].help };
    // Private chat: no commands, everything is in the Mini App. Groups keep /pari, which links the chat.
    await bot.call("deleteMyCommands", { scope: { type: "all_private_chats" }, language_code });
    await bot.call("setMyCommands", { commands: [{ command: "pari", description: t.cmdPari }, help], scope: { type: "all_group_chats" }, language_code });
  }
  done.push("texts");
  // Default for everyone; /start sets it in the person's language for their own chat.
  await bot.call("setChatMenuButton", { menu_button: { type: "web_app", text: TEXTS.en.menuButton, web_app: { url: env.APP_URL } } });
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
    message_id?: number;
    chat: { id: number; type: string; title?: string };
    from?: { id: number; first_name: string; language_code?: string; is_bot?: boolean; username?: string };
    text?: string;
    migrate_to_chat_id?: number;
    successful_payment?: {
      currency: string;
      total_amount: number;
      invoice_payload: string;
      telegram_payment_charge_id: string;
      subscription_expiration_date?: number;
      is_recurring?: boolean;
      is_first_recurring?: boolean;
    };
  };
  my_chat_member?: {
    chat: { id: number; type: string; title?: string };
    from?: { id: number; first_name: string; is_bot?: boolean; language_code?: string };
    old_chat_member?: { status: string };
    new_chat_member: { status: string };
  };
  callback_query?: {
    id: string;
    from: { id: number; first_name: string; last_name?: string; username?: string; language_code?: string; is_bot?: boolean };
    data?: string;
    message?: { chat: { id: number }; message_id?: number };
  };
  pre_checkout_query?: {
    id: string;
    from: { id: number; language_code?: string };
    currency: string;
    total_amount: number;
    invoice_payload: string;
  };
  inline_query?: {
    id: string;
    from: { id: number; first_name: string; language_code?: string };
    query: string;
    chat_type?: string;
  };
}

export async function handleUpdate(env: Env, bot: Bot, svc: Service, update: Update): Promise<void> {
  if (update.my_chat_member) {
    const u = update.my_chat_member;
    const st = u.new_chat_member.status;
    if (st === "left" || st === "kicked") return svc.forgetChat(u.chat.id);
    if (u.chat.type === "private" || !u.from || u.from.is_bot) return;
    await svc.rememberChatUser(u.chat.id, u.from.id, u.from.first_name);
    const was = u.old_chat_member?.status;
    if (was && was !== "left" && was !== "kicked") return; // only when the bot has just arrived
    // Added by hand: welcome the group with the "create the kitty" card. When it was added from the
    // app, "/start g_…" links a kitty and answers instead, so wait a moment and stay quiet then.
    await new Promise((r) => setTimeout(r, greetDelay));
    if (await svc.recentlyGreeted(u.chat.id)) return;
    await sendGroupOpen(env, bot, svc, u.chat.id, (u.chat as { title?: string }).title ?? null, pickLang(u.from.language_code));
    return;
  }

  // "👋 Sono Matteo" under a group notice: ties that name in the kitty to whoever tapped it.
  if (update.callback_query) {
    const q = update.callback_query;
    const t = TEXTS[pickLang(q.from.language_code)];
    let text = t.claimFailed;
    if (q.data?.startsWith("tut:") && q.message) {
      const step = Number(q.data.slice(4));
      const mid = (q.message as { message_id?: number }).message_id;
      if (step >= 1 && step <= TUTORIAL_STEPS && mid) await sendTutorial(env, bot, q.message.chat.id, pickLang(q.from.language_code), step, mid);
      await bot.call("answerCallbackQuery", { callback_query_id: q.id }).catch(() => {});
      return;
    }
    if (q.data?.startsWith("pub:") && q.message) {
      const choice = q.data.slice(4);
      if (choice === "username" || choice === "name" || choice === "no") {
        await svc.setListing(q.from.id, choice);
        text = t.listingSaved(choice);
        const mid = (q.message as { message_id?: number }).message_id;
        if (mid) await bot.call("editMessageText", { chat_id: q.message.chat.id, message_id: mid, text: `${t.listingAsk}\n\n✅ ${t.listingSaved(choice)}`, parse_mode: "HTML" }).catch(() => {});
      }
    } else if (q.data?.startsWith("c:") && q.message && !q.from.is_bot) {
      const r = await svc.claimFromChat(q.data.slice(2), q.message.chat.id, q.from);
      text = r.ok ? t.claimDone(r.name, r.group) : r.reason === "taken" ? t.claimTaken : r.reason === "member" ? t.claimAlready : t.claimFailed;
    }
    await bot.call("answerCallbackQuery", { callback_query_id: q.id, text, show_alert: false }).catch(() => {});
    return;
  }

  // Stars: Telegram asks before charging; the answer must come within 10 seconds.
  if (update.pre_checkout_query) {
    const q = update.pre_checkout_query;
    const check = q.currency === "XTR" ? await svc.checkPayload(q.invoice_payload, q.from.id, q.total_amount) : { ok: false as const, reason: "currency" };
    await bot.call("answerPreCheckoutQuery", {
      pre_checkout_query_id: q.id,
      ok: check.ok,
      ...(check.ok ? {} : { error_message: TEXTS[pickLang(q.from.language_code)].payRefused }),
    });
    return;
  }

  if (update.message?.successful_payment && update.message.from) {
    const m = update.message;
    const sp = m.successful_payment!;
    const lang = pickLang(m.from!.language_code);
    const t = TEXTS[lang];
    const done = await svc.recordStars({
      charge: sp.telegram_payment_charge_id,
      userId: m.from!.id,
      payload: sp.invoice_payload,
      total: sp.total_amount,
      expires: sp.subscription_expiration_date,
      recurring: sp.is_recurring && !sp.is_first_recurring,
    });
    if (!done) return;
    if (done.kind === "tip") {
      await bot.tryMessage(m.chat.id, t.thanksTip);
    } else if (!done.renewal) {
      const st = await svc.groupState(done.groupId, m.from!.id);
      const until = done.plan === "forever" ? null : new Date(done.until).toLocaleDateString(lang, { day: "numeric", month: "long" });
      await bot.tryMessage(m.chat.id, t.thanksPlus(escapeHtml(st.name), until), openKeyboard(env, lang, st.invite));
      await notifyGroup(env, bot, svc, st, (tt) => tt.noticePlus(memberName(st, st.myMemberId ?? ""))).catch(() => false);
    }
    // Once: ask whether to appear on the public supporters list (and how).
    if (await svc.needsListingQuestion(m.from!.id)) {
      // Hidden until they answer; asked only this once.
      await svc.setListing(m.from!.id, "no");
      const handle = (m.from as { username?: string }).username;
      const choices = [
        ...(handle ? [{ text: t.listingUsername(handle), callback_data: "pub:username" }] : []),
        { text: t.listingName(m.from!.first_name), callback_data: "pub:name" },
        { text: t.listingNo, callback_data: "pub:no" },
      ];
      await bot.tryMessage(m.chat.id, t.listingAsk, { reply_markup: { inline_keyboard: choices.map((c) => [c]) } });
    }
    return;
  }

  if (update.message?.migrate_to_chat_id) {
    await svc.migrateChat(update.message.chat.id, update.message.migrate_to_chat_id);
    return;
  }

  if (update.message?.text) {
    const m = update.message;
    if (m.chat.type !== "private" && m.from && !m.from.is_bot) await svc.rememberChatUser(m.chat.id, m.from.id, m.from.first_name);
    const lang = pickLang(m.from?.language_code);
    const t = TEXTS[lang];
    const [first, payload = ""] = m.text!.trim().split(/\s+/);
    const cmd = first.toLowerCase().replace(`@${env.BOT_USERNAME.toLowerCase()}`, "");
    if (cmd === "/aiuto" || cmd === "/help") {
      await sendTutorial(env, bot, m.chat.id, lang, 1);
      if (m.chat.type !== "private") await tidy(env, bot, svc, m, lang);
    } else if (m.chat.type === "private" && cmd === "/start" && /^plus_[A-Za-z0-9_-]{6,32}$/.test(payload) && m.from) {
      // From the browser's "Activate with Telegram": the two Stars invoices for that kitty.
      const g = await svc.plusTarget(payload.slice(5));
      if (!g) await bot.tryMessage(m.chat.id, t.plusNoKitty);
      else if (g.forever) await bot.tryMessage(m.chat.id, t.plusAlready(escapeHtml(g.name)));
      else {
        const [month, forever] = await Promise.all([
          plusInvoice(bot, t, payload.slice(5), g.name, "month", m.from.id),
          plusInvoice(bot, t, payload.slice(5), g.name, "forever", m.from.id),
        ]);
        await bot.tryMessage(m.chat.id, t.plusOffer(escapeHtml(g.name)), {
          reply_markup: { inline_keyboard: [[{ text: t.plusMonthButton, url: month }], [{ text: t.plusForeverButton, url: forever }]] },
        });
      }
    } else if (m.chat.type === "private" && cmd === "/start") {
      // The credits line is required by NOTICE (AGPL 7(b)).
      await bot.tryMessage(m.chat.id, `${t.welcome(escapeHtml(m.from?.first_name ?? ""))}\n\n${t.credits(CREDITS.author, CREDITS.instagram, CREDITS.github)}`, {
        link_preview_options: { is_disabled: true },
        reply_markup: { inline_keyboard: [[{ text: t.openButton, web_app: { url: env.APP_URL } }]] },
      });
      await bot.call("setChatMenuButton", { chat_id: m.chat.id, menu_button: { type: "web_app", text: t.menuButton, web_app: { url: env.APP_URL } } }).catch(() => {});
      // First time: the visual tutorial, one card at a time.
      if (await svc.firstTutorial(m.chat.id)) await sendTutorial(env, bot, m.chat.id, lang, 1);
    } else if (m.chat.type !== "private" && cmd === "/start" && payload === "admin") {
      // Sent by Telegram after "Rendimi amministratore": nothing to answer, just tidy up.
      await tidy(env, bot, svc, m, lang);
    } else if (m.chat.type !== "private" && cmd === "/start" && payload.startsWith("g_") && m.from) {
      // The bot was just added from the app ("Avvisi nel gruppo"): link that kitty to this chat.
      await svc.markGreeted(m.chat.id);
      const chat: ChatRef = { chatId: m.chat.id, title: m.chat.title ?? null, lang };
      const linked = await svc.linkChatByInvite(payload.slice(2), m.from.id, chat);
      if (linked) await bot.tryMessage(m.chat.id, t.chatLinked(escapeHtml(linked.name)), openKeyboard(env, lang, payload.slice(2)));
      else await bot.tryMessage(m.chat.id, t.chatLinkFailed);
      await tidy(env, bot, svc, m, lang);
    } else if (m.chat.type !== "private" && (cmd === "/pari" || cmd === "/start")) {
      // The button carries this chat's token: the kitty opened from it will post its news here.
      await sendGroupOpen(env, bot, svc, m.chat.id, m.chat.title ?? null, lang);
      await tidy(env, bot, svc, m, lang);
    } else if (m.chat.type === "private" && !cmd.startsWith("/") && !(m as { via_bot?: unknown }).via_bot) {
      await bot.tryMessage(m.chat.id, t.useApp, { reply_markup: { inline_keyboard: [[{ text: t.menuButton, web_app: { url: env.APP_URL } }]] } });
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

// ---------- news posted in the kitty's Telegram group ----------

/** Posts a line about the kitty in its linked group chat, if it has one and notifications are on. */
export async function notifyGroup(
  env: Env,
  bot: Bot,
  svc: Service,
  st: GroupState,
  make: (t: BotTexts, fmt: (cents: number) => string) => string,
  /** Extra button rows under "Apri Pari" */
  rows?: (t: BotTexts) => { text: string; callback_data: string }[][],
): Promise<boolean> {
  const target = await svc.chatTarget(st.id);
  if (!target) return false;
  const t = TEXTS[target.lang];
  const text = make(t, (c) => money(c, st.currency, target.lang));
  const keyboard = openKeyboard(env, target.lang, st.invite).reply_markup.inline_keyboard as unknown[][];
  const send = (chatId: number) =>
    bot.call("sendMessage", {
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: [...keyboard, ...(rows?.(t) ?? [])] },
    });
  try {
    await send(target.chatId);
    return true;
  } catch (e) {
    if (!(e instanceof TelegramError)) throw e;
    const moved = e.parameters.migrate_to_chat_id;
    if (moved) {
      await svc.migrateChat(target.chatId, moved);
      await send(moved).catch(() => {});
      return true;
    }
    // Removed from the group, or the group is gone: stop trying.
    if (e.code === 403 || /chat not found|not a member|kicked/i.test(e.description)) await svc.forgetChat(target.chatId);
    return false;
  }
}

/** Member name as the group sees it. */
export function memberName(st: GroupState, id: string): string {
  const m = st.members.find((x) => x.id === id);
  // Tip supporters carry their sparkle in the group news too.
  return escapeHtml(m?.name ?? "?") + (m?.supporter ? " ✨" : "");
}

/** Removes the command that started the bot, so the group keeps only the bot's answer.
 *  Telegram allows it only when the bot is an admin with "delete messages": otherwise it stays. */
async function tidy(env: Env, bot: Bot, svc: Service, m: { chat: { id: number }; message_id?: number }, lang: Lang): Promise<void> {
  if (!m.message_id) return;
  const deleted = await bot.call("deleteMessage", { chat_id: m.chat.id, message_id: m.message_id }).then(
    () => true,
    () => false,
  );
  // Not allowed: ask once to be made admin with only "delete messages".
  if (!deleted && (await svc.firstAdminHint(m.chat.id))) {
    const t = TEXTS[lang];
    await bot.tryMessage(m.chat.id, t.adminHint, {
      reply_markup: { inline_keyboard: [[{ text: t.adminButton, url: `https://t.me/${env.BOT_USERNAME}?startgroup=admin&admin=delete_messages` }]] },
    });
  }
}

/** How to call someone in a group message: @username, or a mention by id that still notifies them. */
export function mention(name: string, userId: number | null, username: string | null): string {
  if (username) return `@${escapeHtml(username)}`;
  if (userId && userId > 0) return `<a href="tg://user?id=${userId}">${escapeHtml(name)}</a>`;
  return escapeHtml(name);
}

// ---------- visual tutorial ----------

let greetDelay = 4000;
/** Tests skip the pause before greeting a group. */
export function setGreetDelay(ms: number): void {
  greetDelay = ms;
}

/** The picture of a tutorial step, served by this Worker in the user's language. */
export function tutorialImage(env: Env, lang: Lang, step: number): string {
  return `${env.APP_URL}/tutorial/${lang}/step${step}.jpg`;
}

/** Sends tutorial card `step`, or turns an existing card message into it. */
export async function sendTutorial(env: Env, bot: Bot, chatId: number, lang: Lang, step: number, editMessageId?: number): Promise<void> {
  const tt = TUTORIAL[lang];
  const s = tt.steps[step - 1];
  const caption = `<b>${step}/${TUTORIAL_STEPS} · ${escapeHtml(s.title)}</b>\n${escapeHtml(s.text)}`;
  const nav = [
    ...(step > 1 ? [{ text: tt.back, callback_data: `tut:${step - 1}` }] : []),
    ...(step < TUTORIAL_STEPS ? [{ text: tt.next, callback_data: `tut:${step + 1}` }] : []),
  ];
  const keyboard = [
    nav,
    ...(step >= 2 ? [[{ text: tt.addToGroup, url: `https://t.me/${env.BOT_USERNAME}?startgroup=new&admin=delete_messages` }]] : []),
  ];
  const media = tutorialImage(env, lang, step);
  if (editMessageId) {
    await bot
      .call("editMessageMedia", { chat_id: chatId, message_id: editMessageId, media: { type: "photo", media, caption, parse_mode: "HTML" }, reply_markup: { inline_keyboard: keyboard } })
      .catch(() => {});
  } else {
    await bot.call("sendPhoto", { chat_id: chatId, photo: media, caption, parse_mode: "HTML", reply_markup: { inline_keyboard: keyboard } }).catch((e) => console.error("tutorial", e));
  }
}

/** The "open this group's kitty" card: step 3 of the tutorial with the button that links the kitty. */
async function sendGroupOpen(env: Env, bot: Bot, svc: Service, chatId: number, title: string | null, lang: Lang): Promise<void> {
  const t = TEXTS[lang];
  const token = await svc.chatToken(chatId, title, lang);
  await svc.markGreeted(chatId);
  const keyboard = { inline_keyboard: [[{ text: t.openButton, url: openLink(env, `l_${token}`) }]] };
  try {
    await bot.call("sendPhoto", { chat_id: chatId, photo: tutorialImage(env, lang, 3), caption: t.groupOpen, parse_mode: "HTML", reply_markup: keyboard });
  } catch {
    await bot.tryMessage(chatId, t.groupOpen, { reply_markup: keyboard });
  }
}
