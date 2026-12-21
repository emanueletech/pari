<p align="center"><img src="brand/banner.png" alt="Pari" width="640"></p>

# Pari

[![CI](https://github.com/emanueletech/pari/actions/workflows/ci.yml/badge.svg)](https://github.com/emanueletech/pari/actions/workflows/ci.yml)
[![License: AGPL-3.0 + attribution](https://img.shields.io/badge/license-AGPL--3.0%20%2B%20attribution-1FA37A)](NOTICE)
[![Telegram](https://img.shields.io/badge/Telegram-@PariCassaBot-26A5E4?logo=telegram&logoColor=white)](https://t.me/PariCassaBot)
[![Web](https://img.shields.io/badge/Web-pari.emanueletech.com-1FA37A)](https://pari.emanueletech.com)

**EN** · Pari keeps the shared kitty of a group on Telegram and WhatsApp: flatmates, couples, teams, trips. No sign-up and nothing to download.

- Add an expense in two taps, split equally, by shares or by exact amounts
- Rent and bills that repeat every month on their own
- Smart settle: the fewest transfers that make everyone even
- Pay in one tap with PayPal.me, Revolut.me or a copyable IBAN; the receiver confirms
- Gentle reminders, a full history with undo, six languages
- On WhatsApp: share the kitty's link, everyone picks their name; after each expense the message for the group is ready to send

**IT** · Pari tiene la cassa comune di un gruppo su Telegram e su WhatsApp: coinquilini, coppie, squadre, viaggi. Niente registrazioni, niente app da scaricare.

- Aggiungi una spesa in due tocchi, divisa in parti uguali, per quote o per importi
- Affitto e bollette che si ripetono da soli ogni mese
- Saldo intelligente: il minor numero di bonifici per tornare pari
- Paghi con un tocco tramite PayPal.me, Revolut.me o IBAN da copiare; chi riceve conferma
- Promemoria gentili, cronologia completa con annullamento, sei lingue
- Su WhatsApp: condividi il link della cassa, ognuno sceglie il suo nome; dopo ogni spesa il messaggio per il gruppo è già pronto

<p align="center">
  <img src="docs/screenshots/outer-home-dark.png" width="200" alt="Home, dark theme">
  <img src="docs/screenshots/outer-gruppo.png" width="200" alt="Kitty">
  <img src="docs/screenshots/outer-spesa.png" width="200" alt="New expense">
  <img src="docs/screenshots/outer-salda.png" width="200" alt="Settle up">
</p>

<p align="center">
  <a href="https://github.com/user-attachments/assets/ca6d004a-2914-4535-a94d-6660588161b7"><img src="docs/promo/pari-story.gif" width="300" alt="Pari in 17 seconds"></a>
</p>

<p align="center"><sub>▶️ Pari in 17 seconds · <a href="https://github.com/emanueletech/pari/raw/main/docs/promo/pari-story.mp4">download the video</a></sub></p>

Pari adapts to wide screens too: on the unfolded inner display of foldable phones such as iPhone Duo it uses the full width, and in landscape it switches to two columns. It follows Telegram's theme and safe areas, so nothing ends up under the camera or the fold.

<p align="center">
  <img src="docs/screenshots/inner-gruppo.png" width="290" alt="Unfolded display">
  <img src="docs/screenshots/inner-land-gruppo.png" width="400" alt="Unfolded display, landscape">
</p>

<sub>Device frames: Apple Design Resources product bezels, used under Apple's terms to show the app. They are not covered by this project's license.</sub>

## Come si usa / How to use

| | IT | EN |
|---|---|---|
| In a group | Nel gruppo scrivi `@PariCassaBot` e tocca «Apri Pari»: chi la apre entra nella stessa cassa | In the group type `@PariCassaBot` and tap “Open Pari”: everyone who opens it joins the same kitty |
| From the bot | Apri [@PariCassaBot](https://t.me/PariCassaBot), crea una cassa e condividila nel gruppo | Open [@PariCassaBot](https://t.me/PariCassaBot), create a kitty and share it to the group |
| People not on Telegram yet | Aggiungili per nome: prendono il loro posto quando aprono Pari | Add them by name: they take their place when they open Pari |
| On WhatsApp | Apri [pari.emanueletech.com](https://pari.emanueletech.com), crea la cassa e condividi il link nel gruppo: ognuno sceglie il suo nome. Dopo ogni spesa il messaggio per il gruppo è già pronto | Open [pari.emanueletech.com](https://pari.emanueletech.com), create a kitty and share its link in the group: everyone picks their name. After each expense, the message for the group is ready to send |

**In the browser** · No account or password: Pari remembers the device, and a personal link (in Settings) signs you in on others. It can be added to the home screen like an app. Telegram and browser users can share the same kitty. Pari Plus is activated with Telegram Stars, also for kitties used from WhatsApp. / **Dal browser** · Niente account né password: Pari si ricorda del dispositivo e un link personale (nelle impostazioni) fa entrare dagli altri. Si può aggiungere alla schermata Home come un'app. Nella stessa cassa possono stare persone da Telegram e dal browser. Pari Plus si attiva con le Stelle di Telegram, anche per le casse usate da WhatsApp.

The bot never needs to be a member of the group. The kitty is tied to the chat through the `chat_instance` that Telegram passes to a Mini App opened from a link, and every message in the group is a card shared by a person.

## Architettura / Architecture

One Cloudflare Worker serves everything:

- `web/` · the Mini App (Preact + Vite, Telegram theme colours, native main and back buttons)
- `worker/src/api.ts` · JSON API; every request is authenticated with the signed Telegram `initData`
- `worker/src/bot.ts` · bot webhook (`/start`, `/pari`, inline mode) and self-configuration
- `worker/src/index.ts` · daily cron for monthly expenses and private notifications
- `worker/src/landing.ts` · the public page at the web address (`/`, `/it`, `/es`…), written into the HTML so search engines can read it; people coming from Telegram, an invite link or already signed in go straight to the app
- `worker/src/schema.ts` · D1 schema, migrated automatically on first request
- `shared/money.ts` · integer-cents splitting and the smart-settle algorithm, used by both sides

Amounts are always integer cents, and leftover cents from a split are handed out deterministically, so every split adds up exactly.

## Sviluppo / Development

```sh
npm install
npm test            # unit + API tests on an in-memory D1
npm run typecheck
npm run build       # builds the Mini App into dist/
```

Run it locally with Wrangler (the bot token can be a fake one; Telegram calls will fail, the rest works):

```sh
echo 'BOT_TOKEN=123456:TEST-token' > .dev.vars
npx wrangler dev
node scripts/initdata.mjs 1 Marco chat-A    # prints test initData for a fake Telegram user
```

## Pubblicazione / Deploy

1. Create the bot with [@BotFather](https://t.me/BotFather) and set `BOT_USERNAME` in `wrangler.jsonc`. The config serves the official instance at `pari.emanueletech.com`: for your own copy, put your domain in `routes` and `APP_URL`, or remove both to use your workers.dev address (with `APP_URL` set, workers.dev redirects to it).
2. `npm run deploy`: Wrangler creates the `pari` D1 database on the first deploy. With Cloudflare Workers Builds, use `npx wrangler deploy --x-provision` as the deploy command.
3. Set the bot token as a secret: `npx wrangler secret put BOT_TOKEN` (or in the dashboard, Settings → Variables and Secrets).
4. Open `https://<your-worker-url>/setup` once: it sets the webhook, commands, descriptions in six languages and the menu button (`/setup?photo` also sets the mascot as the bot's profile photo). The daily job uses `APP_URL` for its links.
5. In @BotFather enable inline mode (`/setinline`) and set the same URL as the bot's main Mini App.

## Sostenitori / Supporters

<a href="https://emanueletech.com/sostenitori"><img src="https://emanueletech.com/supporters.svg" alt="Sostenitori di Pari e Carica Qui" width="720"></a>

Pari is free. If it helps you, buy it a coffee in Telegram Stars from **Settings → Buy Pari a coffee** in the app. Only supporters who choose to be listed appear here, and amounts are never shown.

Pari è gratis. Se ti è utile, offrigli un caffè in Stelle da **Impostazioni → Offri un caffè a Pari**. Qui compare solo chi lo sceglie, e gli importi non vengono mai mostrati.

## Licenza / License

GNU AGPL v3 with an attribution term: every copy, including hosted ones, must keep the
"Pari · creato da Emanuele Tech" credits visible in the app and in the bot's /start message,
and must publish its source. To remove the credits you need a [commercial license](COMMERCIAL.md).
See [LICENSE](LICENSE) and [NOTICE](NOTICE). Versions before 11 December 2026 were MIT.
The device frames in `docs/screenshots` belong to Apple and are excluded.

GNU AGPL v3 con un termine di attribuzione: ogni copia, anche ospitata su un server, deve
lasciare visibili i crediti "Pari · creato da Emanuele Tech" nell'app e nel messaggio /start
del bot, e deve pubblicare il proprio codice. Per toglierli serve una
[licenza commerciale](COMMERCIAL.md).

<sub>Pari is not affiliated with Telegram or WhatsApp. Names and logos belong to their respective owners. / Pari non è affiliato a Telegram né a WhatsApp.</sub>
