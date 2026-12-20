// Texts the bot sends in chats, in every supported language.
import type { Lang } from "../../shared/types";

export interface BotTexts {
  shortDescription: string;
  description: string;
  cmdPari: string;
  menuButton: string;
  /** Answer to plain text in the private chat: everything happens in the Mini App. */
  useApp: string;
  openButton: string;
  welcome: (name: string) => string;
  openInChat: string;
  inlineTitle: string;
  inlineDescription: string;
  inviteCard: (group: string) => string;
  summaryCard: (group: string, monthTotal: string, lines: string[]) => string;
  allEven: string;
  expenseCard: (who: string, title: string, amount: string, people: number) => string;
  remindCard: (name: string, amount: string, to: string) => string;
  remindDm: (from: string, group: string, amount: string, to: string) => string;
  recurringDm: (group: string, title: string, amount: string, share: string) => string;
  paymentDm: (from: string, amount: string, group: string) => string;
  groupOpen: string;
  chatLinked: (group: string) => string;
  chatLinkFailed: string;
  noticeExpense: (who: string, title: string, amount: string, payer: string, people: number) => string;
  noticeEdited: (who: string, title: string, before: string, after: string) => string;
  noticeDeleted: (who: string, title: string, amount: string) => string;
  noticePayment: (from: string, to: string, amount: string) => string;
  noticeRecurring: (title: string, amount: string, people: number) => string;
  noticeKittyDeleted: (who: string, group: string) => string;
  noticePaymentCancelled: (who: string, from: string, to: string, amount: string) => string;
  noticeOwes: (payer: string, list: string) => string;
  credits: (author: string, instagram: string, github: string) => string;
  plusTitle: string;
  plusNoKitty: string;
  plusAlready: (group: string) => string;
  plusOffer: (group: string) => string;
  plusMonthButton: string;
  plusForeverButton: string;
  plusDescMonth: (group: string) => string;
  plusDescForever: (group: string) => string;
  tipDesc: string;
  payRefused: string;
  thanksTip: string;
  thanksPlus: (group: string, until: string | null) => string;
  noticePlus: (who: string) => string;
  adminHint: string;
  adminButton: string;
  claimButton: (name: string) => string;
  claimDone: (name: string, group: string) => string;
  claimTaken: string;
  claimAlready: string;
  claimFailed: string;
  listingAsk: string;
  listingUsername: (handle: string) => string;
  listingName: (name: string) => string;
  listingNo: string;
  listingSaved: (choice: "username" | "name" | "no") => string;
}

export const LOCALES: Record<Lang, string> = {
  it: "it-IT",
  en: "en-GB",
  es: "es-ES",
  pt: "pt-BR",
  de: "de-DE",
  fr: "fr-FR",
};

const it: BotTexts = {
  shortDescription: "Dividete le spese del gruppo senza calcoli: chi ha pagato, chi deve, e un tocco per tornare pari.",
  description:
    "Pari tiene la cassa comune del tuo gruppo: casa, coppia, squadra, viaggi.\n\n➕ Aggiungi una spesa in due tocchi\n🔁 Affitto e bollette che si ripetono da soli\n🧮 Saldo intelligente: il minor numero di bonifici\n💸 Paghi con PayPal o IBAN in un tocco\n\nNiente registrazioni, niente app da scaricare. Apri Pari dal tuo gruppo e siete pari.",
  cmdPari: "Apri la cassa di questo gruppo",
  menuButton: "Apri",
  useApp: "Pari si usa dall'app: tocca <b>Apri</b> qui sotto.",
  openButton: "Apri Pari",
  welcome: (n) =>
    `Ciao ${n}! Sono <b>Pari</b> 🪙\n\nTengo la cassa comune dei tuoi gruppi: spese, quote e chi deve a chi.\n\n<b>Come si usa in un gruppo:</b> scrivi <code>@PariCassaBot</code> nel gruppo e tocca «Apri Pari», oppure apri Pari qui e condividi la cassa nel gruppo.`,
  openInChat: "Apri la cassa comune di questa chat con Pari.",
  inlineTitle: "Apri Pari in questa chat",
  inlineDescription: "La cassa comune: spese, quote e chi deve a chi",
  inviteCard: (g) => `🪙 <b>${g}</b> usa Pari per dividere le spese.\nTocca qui sotto per entrare.`,
  summaryCard: (g, t, l) => `🪙 <b>${g}</b>\nSpese di questo mese: <b>${t}</b>\n\n<b>Per essere pari:</b>\n${l.join("\n")}`,
  allEven: "Siete pari! ✨",
  expenseCard: (w, t, a, p) => `🧾 ${w} ha aggiunto <b>${t}</b>: ${a}, diviso tra ${p} persone.`,
  remindCard: (n, a, to) => `🔔 Promemoria gentile per <b>${n}</b>: ${a} a ${to} per essere pari.`,
  remindDm: (f, g, a, to) => `🔔 ${f} ti ricorda che in <b>${g}</b> devi ${a} a ${to}.`,
  recurringDm: (g, t, a, s) => `🔁 In <b>${g}</b> è stata aggiunta la spesa ricorrente <b>${t}</b> (${a}). La tua quota: ${s}.`,
  paymentDm: (f, a, g) => `💸 ${f} dice di averti pagato ${a} in <b>${g}</b>. Apri Pari per confermare.`,
  groupOpen: "🪙 Tocca «Apri Pari» per aprire la cassa di questo gruppo. Da lì in poi segnalo qui ogni nuova spesa e ogni pagamento.",
  chatLinked: (g) => `✅ Questo gruppo è collegato alla cassa <b>${g}</b>.\nDa ora segnalo qui ogni nuova spesa e ogni pagamento.`,
  chatLinkFailed: "Non riesco a collegare la cassa: aprila da Pari e riprova da Impostazioni → Avvisi nel gruppo.",
  noticeExpense: (w, t, a, p, n) => `🧾 <b>${w}</b> ha aggiunto <b>${t}</b>: ${a}\nPagato da ${p} · diviso tra ${n} ${n === 1 ? "persona" : "persone"}`,
  noticeEdited: (w, t, b, a) => `✏️ <b>${w}</b> ha modificato <b>${t}</b>: ${b} → ${a}`,
  noticeDeleted: (w, t, a) => `🗑 <b>${w}</b> ha eliminato <b>${t}</b> (${a})`,
  noticePayment: (f, to, a) => `💸 <b>${f}</b> ha dato ${a} a <b>${to}</b>`,
  noticeRecurring: (t, a, n) => `🔁 Aggiunta in automatico <b>${t}</b>: ${a}, divisa tra ${n} ${n === 1 ? "persona" : "persone"}`,
  noticeKittyDeleted: (w, g) => `🗑 <b>${w}</b> ha eliminato la cassa <b>${g}</b>. Da ora non scrivo più qui.`,
  noticePaymentCancelled: (w, f, to, a) => `↩️ <b>${w}</b> ha annullato il pagamento di ${a} da ${f} a ${to}`,
  noticeOwes: (p, l) => `👉 Devono a ${p}: ${l}`,
  credits: (a, ig, gh) => `Creato da ${a} · <a href="${ig}">Instagram</a> · <a href="${gh}">GitHub</a>`,
  plusTitle: "Pari Plus",
  plusNoKitty: "Questa cassa non esiste più.",
  plusAlready: (g) => `✨ La cassa «${g}» ha già Pari Plus per sempre.`,
  plusOffer: (g) => `✨ <b>Pari Plus per «${g}»</b>\nScontrini in foto, spese in altre valute ed etichette personalizzate, per tutta la cassa (anche chi la usa da WhatsApp).\n\nNon serve essere nella cassa su Telegram: scegli e paga con le Stelle.`,
  plusMonthButton: "100 ⭐ al mese",
  plusForeverButton: "300 ⭐ per sempre",
  plusDescMonth: (g) => `Pari Plus per la cassa «${g}» per un mese, si rinnova da solo: scontrini in foto, spese in altre valute, etichette personalizzate. Vale per tutto il gruppo.`,
  plusDescForever: (g) => `Pari Plus per sempre sulla cassa «${g}»: scontrini in foto, spese in altre valute, etichette personalizzate. Vale per tutto il gruppo.`,
  tipDesc: "Grazie! Pari resta gratis per tutti anche grazie a te. Ricevi il badge ✨ Sostenitore.",
  payRefused: "Questo pagamento non è più valido. Riapri Pari e riprova.",
  thanksTip: "☕ Grazie del caffè! Da ora hai il badge ✨ Sostenitore in tutte le tue casse.",
  thanksPlus: (g, u) => (u ? `✨ Pari Plus è attivo sulla cassa <b>${g}</b> fino al ${u} e si rinnova da solo. Puoi disdirlo quando vuoi dalle impostazioni di Telegram.` : `✨ Pari Plus è attivo per sempre sulla cassa <b>${g}</b>. Grazie!`),
  noticePlus: (w) => `✨ <b>${w}</b> ha attivato Pari Plus per questa cassa: scontrini in foto, spese in altre valute ed etichette personalizzate per tutti.`,
  adminHint: "🧹 Per tenere pulito il gruppo posso cancellare i comandi a cui rispondo, ma devo essere amministratore con il solo permesso «Elimina messaggi».",
  adminButton: "Rendimi amministratore",
  claimButton: (n) => `👋 Sono ${n}`,
  claimDone: (n, g) => `Fatto: ora sei ${n} nella cassa ${g}`,
  claimTaken: "Questo nome è già collegato a qualcun altro",
  claimAlready: "Fai già parte di questa cassa",
  claimFailed: "Non riesco a collegarti: apri Pari e scegli il tuo nome",
  listingAsk: "✨ Vuoi comparire nella pagina dei sostenitori di Pari (anche nel README su GitHub)? Gli importi non vengono mai mostrati.",
  listingUsername: (h) => `Sì, come @${h}`,
  listingName: (n) => `Sì, solo come ${n}`,
  listingNo: "No, grazie",
  listingSaved: (c) => (c === "no" ? "Ok, non comparirai. Puoi cambiare idea dalle Impostazioni." : "Fatto: comparirai tra i sostenitori. Puoi cambiare idea dalle Impostazioni."),
};

const en: BotTexts = {
  shortDescription: "Split group expenses with no maths: who paid, who owes, and one tap to get even.",
  description:
    "Pari keeps your group's shared kitty: home, couple, team, trips.\n\n➕ Add an expense in two taps\n🔁 Rent and bills that repeat on their own\n🧮 Smart settle: the fewest transfers possible\n💸 Pay by PayPal or IBAN in one tap\n\nNo sign-up, nothing to download. Open Pari from your group and you're even.",
  cmdPari: "Open this group's kitty",
  menuButton: "Open",
  useApp: "Pari works in the app: tap <b>Open</b> below.",
  openButton: "Open Pari",
  welcome: (n) =>
    `Hi ${n}! I'm <b>Pari</b> 🪙\n\nI keep the shared kitty for your groups: expenses, shares and who owes whom.\n\n<b>In a group:</b> type <code>@PariCassaBot</code> in the group and tap “Open Pari”, or open Pari here and share the kitty to the group.`,
  openInChat: "Open this chat's shared kitty with Pari.",
  inlineTitle: "Open Pari in this chat",
  inlineDescription: "The shared kitty: expenses, shares and who owes whom",
  inviteCard: (g) => `🪙 <b>${g}</b> uses Pari to split expenses.\nTap below to join.`,
  summaryCard: (g, t, l) => `🪙 <b>${g}</b>\nSpent this month: <b>${t}</b>\n\n<b>To get even:</b>\n${l.join("\n")}`,
  allEven: "You're all even! ✨",
  expenseCard: (w, t, a, p) => `🧾 ${w} added <b>${t}</b>: ${a}, split between ${p} people.`,
  remindCard: (n, a, to) => `🔔 Friendly reminder for <b>${n}</b>: ${a} to ${to} to get even.`,
  remindDm: (f, g, a, to) => `🔔 ${f} reminds you that in <b>${g}</b> you owe ${a} to ${to}.`,
  recurringDm: (g, t, a, s) => `🔁 The recurring expense <b>${t}</b> (${a}) was added in <b>${g}</b>. Your share: ${s}.`,
  paymentDm: (f, a, g) => `💸 ${f} says they paid you ${a} in <b>${g}</b>. Open Pari to confirm.`,
  groupOpen: "🪙 Tap «Open Pari» to open this group's kitty. From then on I'll post every new expense and payment here.",
  chatLinked: (g) => `✅ This group is now linked to the kitty <b>${g}</b>.\nI'll post every new expense and payment here.`,
  chatLinkFailed: "I couldn't link the kitty: open it in Pari and try again from Settings → Group notifications.",
  noticeExpense: (w, t, a, p, n) => `🧾 <b>${w}</b> added <b>${t}</b>: ${a}\nPaid by ${p} · split between ${n} ${n === 1 ? "person" : "people"}`,
  noticeEdited: (w, t, b, a) => `✏️ <b>${w}</b> changed <b>${t}</b>: ${b} → ${a}`,
  noticeDeleted: (w, t, a) => `🗑 <b>${w}</b> deleted <b>${t}</b> (${a})`,
  noticePayment: (f, to, a) => `💸 <b>${f}</b> paid ${a} to <b>${to}</b>`,
  noticeRecurring: (t, a, n) => `🔁 Added automatically: <b>${t}</b>, ${a}, split between ${n} ${n === 1 ? "person" : "people"}`,
  noticeKittyDeleted: (w, g) => `🗑 <b>${w}</b> deleted the kitty <b>${g}</b>. I won't post here any more.`,
  noticePaymentCancelled: (w, f, to, a) => `↩️ <b>${w}</b> cancelled the ${a} payment from ${f} to ${to}`,
  noticeOwes: (p, l) => `👉 Owe ${p}: ${l}`,
  credits: (a, ig, gh) => `Made by ${a} · <a href="${ig}">Instagram</a> · <a href="${gh}">GitHub</a>`,
  plusTitle: "Pari Plus",
  plusNoKitty: "This kitty no longer exists.",
  plusAlready: (g) => `✨ The kitty «${g}» already has Pari Plus forever.`,
  plusOffer: (g) => `✨ <b>Pari Plus for «${g}»</b>\nReceipt photos, expenses in other currencies and custom labels, for the whole kitty (WhatsApp users included).\n\nYou don't need to be in the kitty on Telegram: pick a plan and pay with Stars.`,
  plusMonthButton: "100 ⭐ a month",
  plusForeverButton: "300 ⭐ forever",
  plusDescMonth: (g) => `Pari Plus for the kitty «${g}» for one month, renews by itself: receipt photos, expenses in other currencies, custom labels. For the whole group.`,
  plusDescForever: (g) => `Pari Plus forever on the kitty «${g}»: receipt photos, expenses in other currencies, custom labels. For the whole group.`,
  tipDesc: "Thank you! You help keep Pari free for everyone. You get the ✨ Supporter badge.",
  payRefused: "This payment is no longer valid. Open Pari again and retry.",
  thanksTip: "☕ Thanks for the coffee! You now have the ✨ Supporter badge in all your kitties.",
  thanksPlus: (g, u) => (u ? `✨ Pari Plus is on for the kitty <b>${g}</b> until ${u} and renews by itself. You can cancel any time from Telegram's settings.` : `✨ Pari Plus is on forever for the kitty <b>${g}</b>. Thank you!`),
  noticePlus: (w) => `✨ <b>${w}</b> turned on Pari Plus for this kitty: receipt photos, expenses in other currencies and custom labels for everyone.`,
  adminHint: "🧹 To keep the group tidy I can delete the commands I answer, but I need to be an admin with just the «Delete messages» right.",
  adminButton: "Make me admin",
  claimButton: (n) => `👋 I'm ${n}`,
  claimDone: (n, g) => `Done: you are now ${n} in the kitty ${g}`,
  claimTaken: "This name is already linked to someone else",
  claimAlready: "You are already in this kitty",
  claimFailed: "I can't link you: open Pari and pick your name",
  listingAsk: "✨ Would you like to appear on Pari's supporters page (and in the README on GitHub)? Amounts are never shown.",
  listingUsername: (h) => `Yes, as @${h}`,
  listingName: (n) => `Yes, just as ${n}`,
  listingNo: "No, thanks",
  listingSaved: (c) => (c === "no" ? "OK, you won't be listed. You can change this in Settings." : "Done: you'll be listed among the supporters. You can change this in Settings."),
};

const es: BotTexts = {
  shortDescription: "Dividid los gastos del grupo sin cuentas: quién pagó, quién debe y un toque para quedar en paz.",
  description:
    "Pari lleva el bote común de tu grupo: casa, pareja, equipo, viajes.\n\n➕ Añade un gasto en dos toques\n🔁 Alquiler y facturas que se repiten solos\n🧮 Saldo inteligente: el menor número de transferencias\n💸 Paga con PayPal o IBAN en un toque\n\nSin registros, nada que descargar. Abre Pari desde tu grupo y quedáis en paz.",
  cmdPari: "Abrir el bote de este grupo",
  menuButton: "Abrir",
  useApp: "Pari se usa desde la app: toca <b>Abrir</b> aquí abajo.",
  openButton: "Abrir Pari",
  welcome: (n) =>
    `¡Hola ${n}! Soy <b>Pari</b> 🪙\n\nLlevo el bote común de tus grupos: gastos, partes y quién debe a quién.\n\n<b>En un grupo:</b> escribe <code>@PariCassaBot</code> en el grupo y toca «Abrir Pari», o abre Pari aquí y comparte el bote en el grupo.`,
  openInChat: "Abre el bote común de este chat con Pari.",
  inlineTitle: "Abrir Pari en este chat",
  inlineDescription: "El bote común: gastos, partes y quién debe a quién",
  inviteCard: (g) => `🪙 <b>${g}</b> usa Pari para dividir los gastos.\nToca abajo para entrar.`,
  summaryCard: (g, t, l) => `🪙 <b>${g}</b>\nGastos de este mes: <b>${t}</b>\n\n<b>Para quedar en paz:</b>\n${l.join("\n")}`,
  allEven: "¡Estáis en paz! ✨",
  expenseCard: (w, t, a, p) => `🧾 ${w} añadió <b>${t}</b>: ${a}, dividido entre ${p} personas.`,
  remindCard: (n, a, to) => `🔔 Recordatorio amable para <b>${n}</b>: ${a} a ${to} para quedar en paz.`,
  remindDm: (f, g, a, to) => `🔔 ${f} te recuerda que en <b>${g}</b> debes ${a} a ${to}.`,
  recurringDm: (g, t, a, s) => `🔁 Se añadió el gasto recurrente <b>${t}</b> (${a}) en <b>${g}</b>. Tu parte: ${s}.`,
  paymentDm: (f, a, g) => `💸 ${f} dice que te pagó ${a} en <b>${g}</b>. Abre Pari para confirmarlo.`,
  groupOpen: "🪙 Toca «Abrir Pari» para abrir el bote de este grupo. A partir de ahí aviso aquí de cada gasto y cada pago.",
  chatLinked: (g) => `✅ Este grupo está vinculado al bote <b>${g}</b>.\nDesde ahora aviso aquí de cada gasto nuevo y cada pago.`,
  chatLinkFailed: "No he podido vincular el bote: ábrelo en Pari e inténtalo de nuevo desde Ajustes → Avisos en el grupo.",
  noticeExpense: (w, t, a, p, n) => `🧾 <b>${w}</b> añadió <b>${t}</b>: ${a}\nPagado por ${p} · dividido entre ${n} ${n === 1 ? "persona" : "personas"}`,
  noticeEdited: (w, t, b, a) => `✏️ <b>${w}</b> modificó <b>${t}</b>: ${b} → ${a}`,
  noticeDeleted: (w, t, a) => `🗑 <b>${w}</b> eliminó <b>${t}</b> (${a})`,
  noticePayment: (f, to, a) => `💸 <b>${f}</b> pagó ${a} a <b>${to}</b>`,
  noticeRecurring: (t, a, n) => `🔁 Añadido automáticamente: <b>${t}</b>, ${a}, dividido entre ${n} ${n === 1 ? "persona" : "personas"}`,
  noticeKittyDeleted: (w, g) => `🗑 <b>${w}</b> eliminó el bote <b>${g}</b>. Ya no escribiré aquí.`,
  noticePaymentCancelled: (w, f, to, a) => `↩️ <b>${w}</b> anuló el pago de ${a} de ${f} a ${to}`,
  noticeOwes: (p, l) => `👉 Deben a ${p}: ${l}`,
  credits: (a, ig, gh) => `Creado por ${a} · <a href="${ig}">Instagram</a> · <a href="${gh}">GitHub</a>`,
  plusTitle: "Pari Plus",
  plusNoKitty: "Este bote ya no existe.",
  plusAlready: (g) => `✨ El bote «${g}» ya tiene Pari Plus para siempre.`,
  plusOffer: (g) => `✨ <b>Pari Plus para «${g}»</b>\nTickets en foto, gastos en otras monedas y etiquetas propias, para todo el bote (también quien lo usa desde WhatsApp).\n\nNo hace falta estar en el bote en Telegram: elige y paga con Estrellas.`,
  plusMonthButton: "100 ⭐ al mes",
  plusForeverButton: "300 ⭐ para siempre",
  plusDescMonth: (g) => `Pari Plus para el bote «${g}» durante un mes, se renueva solo: tickets en foto, gastos en otras monedas, etiquetas propias. Para todo el grupo.`,
  plusDescForever: (g) => `Pari Plus para siempre en el bote «${g}»: tickets en foto, gastos en otras monedas, etiquetas propias. Para todo el grupo.`,
  tipDesc: "¡Gracias! Ayudas a que Pari siga gratis para todos. Recibes la insignia ✨ Mecenas.",
  payRefused: "Este pago ya no es válido. Abre Pari de nuevo e inténtalo otra vez.",
  thanksTip: "☕ ¡Gracias por el café! Ahora tienes la insignia ✨ Mecenas en todos tus botes.",
  thanksPlus: (g, u) => (u ? `✨ Pari Plus está activo en el bote <b>${g}</b> hasta el ${u} y se renueva solo. Puedes cancelarlo cuando quieras en los ajustes de Telegram.` : `✨ Pari Plus está activo para siempre en el bote <b>${g}</b>. ¡Gracias!`),
  noticePlus: (w) => `✨ <b>${w}</b> activó Pari Plus en este bote: tickets en foto, gastos en otras monedas y etiquetas propias para todos.`,
  adminHint: "🧹 Para mantener el grupo ordenado puedo borrar los comandos a los que respondo, pero necesito ser administrador solo con el permiso «Eliminar mensajes».",
  adminButton: "Hazme administrador",
  claimButton: (n) => `👋 Soy ${n}`,
  claimDone: (n, g) => `Listo: ahora eres ${n} en el bote ${g}`,
  claimTaken: "Este nombre ya está vinculado a otra persona",
  claimAlready: "Ya formas parte de este bote",
  claimFailed: "No puedo vincularte: abre Pari y elige tu nombre",
  listingAsk: "✨ ¿Quieres aparecer en la página de mecenas de Pari (también en el README de GitHub)? Los importes nunca se muestran.",
  listingUsername: (h) => `Sí, como @${h}`,
  listingName: (n) => `Sí, solo como ${n}`,
  listingNo: "No, gracias",
  listingSaved: (c) => (c === "no" ? "Vale, no aparecerás. Puedes cambiarlo en Ajustes." : "Listo: aparecerás entre los mecenas. Puedes cambiarlo en Ajustes."),
};

const pt: BotTexts = {
  shortDescription: "Dividam as despesas do grupo sem contas: quem pagou, quem deve e um toque para ficar quite.",
  description:
    "Pari cuida da vaquinha do seu grupo: casa, casal, time, viagens.\n\n➕ Adicione uma despesa em dois toques\n🔁 Aluguel e contas que se repetem sozinhos\n🧮 Acerto inteligente: o menor número de transferências\n💸 Pague com PayPal ou IBAN em um toque\n\nSem cadastro, nada para baixar. Abra o Pari no seu grupo e fiquem quites.",
  cmdPari: "Abrir a vaquinha deste grupo",
  menuButton: "Abrir",
  useApp: "O Pari se usa pelo app: toque em <b>Abrir</b> aqui embaixo.",
  openButton: "Abrir Pari",
  welcome: (n) =>
    `Oi ${n}! Eu sou o <b>Pari</b> 🪙\n\nCuido da vaquinha dos seus grupos: despesas, partes e quem deve a quem.\n\n<b>Em um grupo:</b> digite <code>@PariCassaBot</code> no grupo e toque em “Abrir Pari”, ou abra o Pari aqui e compartilhe a vaquinha no grupo.`,
  openInChat: "Abra a vaquinha deste chat com o Pari.",
  inlineTitle: "Abrir Pari neste chat",
  inlineDescription: "A vaquinha: despesas, partes e quem deve a quem",
  inviteCard: (g) => `🪙 <b>${g}</b> usa o Pari para dividir despesas.\nToque abaixo para entrar.`,
  summaryCard: (g, t, l) => `🪙 <b>${g}</b>\nDespesas deste mês: <b>${t}</b>\n\n<b>Para ficar quite:</b>\n${l.join("\n")}`,
  allEven: "Vocês estão quites! ✨",
  expenseCard: (w, t, a, p) => `🧾 ${w} adicionou <b>${t}</b>: ${a}, dividido entre ${p} pessoas.`,
  remindCard: (n, a, to) => `🔔 Lembrete amigável para <b>${n}</b>: ${a} para ${to} para ficar quite.`,
  remindDm: (f, g, a, to) => `🔔 ${f} lembra que em <b>${g}</b> você deve ${a} a ${to}.`,
  recurringDm: (g, t, a, s) => `🔁 A despesa recorrente <b>${t}</b> (${a}) foi adicionada em <b>${g}</b>. Sua parte: ${s}.`,
  paymentDm: (f, a, g) => `💸 ${f} diz que pagou ${a} a você em <b>${g}</b>. Abra o Pari para confirmar.`,
  groupOpen: "🪙 Toque em «Abrir Pari» para abrir a vaquinha deste grupo. A partir daí aviso aqui cada gasto e cada pagamento.",
  chatLinked: (g) => `✅ Este grupo está ligado à vaquinha <b>${g}</b>.\nA partir de agora aviso aqui cada gasto novo e cada pagamento.`,
  chatLinkFailed: "Não consegui ligar a vaquinha: abra-a no Pari e tente de novo em Ajustes → Avisos no grupo.",
  noticeExpense: (w, t, a, p, n) => `🧾 <b>${w}</b> adicionou <b>${t}</b>: ${a}\nPago por ${p} · dividido entre ${n} ${n === 1 ? "pessoa" : "pessoas"}`,
  noticeEdited: (w, t, b, a) => `✏️ <b>${w}</b> alterou <b>${t}</b>: ${b} → ${a}`,
  noticeDeleted: (w, t, a) => `🗑 <b>${w}</b> excluiu <b>${t}</b> (${a})`,
  noticePayment: (f, to, a) => `💸 <b>${f}</b> pagou ${a} a <b>${to}</b>`,
  noticeRecurring: (t, a, n) => `🔁 Adicionado automaticamente: <b>${t}</b>, ${a}, dividido entre ${n} ${n === 1 ? "pessoa" : "pessoas"}`,
  noticeKittyDeleted: (w, g) => `🗑 <b>${w}</b> excluiu a vaquinha <b>${g}</b>. Não vou mais escrever aqui.`,
  noticePaymentCancelled: (w, f, to, a) => `↩️ <b>${w}</b> cancelou o pagamento de ${a} de ${f} para ${to}`,
  noticeOwes: (p, l) => `👉 Devem a ${p}: ${l}`,
  credits: (a, ig, gh) => `Criado por ${a} · <a href="${ig}">Instagram</a> · <a href="${gh}">GitHub</a>`,
  plusTitle: "Pari Plus",
  plusNoKitty: "Esta vaquinha não existe mais.",
  plusAlready: (g) => `✨ A vaquinha «${g}» já tem Pari Plus para sempre.`,
  plusOffer: (g) => `✨ <b>Pari Plus para «${g}»</b>\nRecibos em foto, despesas em outras moedas e etiquetas próprias, para toda a vaquinha (inclusive quem usa pelo WhatsApp).\n\nNão precisa estar na vaquinha no Telegram: escolha e pague com Estrelas.`,
  plusMonthButton: "100 ⭐ por mês",
  plusForeverButton: "300 ⭐ para sempre",
  plusDescMonth: (g) => `Pari Plus para a vaquinha «${g}» por um mês, renova sozinho: recibos por foto, gastos em outras moedas, etiquetas próprias. Para todo o grupo.`,
  plusDescForever: (g) => `Pari Plus para sempre na vaquinha «${g}»: recibos por foto, gastos em outras moedas, etiquetas próprias. Para todo o grupo.`,
  tipDesc: "Obrigado! Você ajuda o Pari a continuar grátis para todos. Ganha o selo ✨ Apoiador.",
  payRefused: "Este pagamento não é mais válido. Abra o Pari de novo e tente outra vez.",
  thanksTip: "☕ Obrigado pelo café! Agora você tem o selo ✨ Apoiador em todas as suas vaquinhas.",
  thanksPlus: (g, u) => (u ? `✨ O Pari Plus está ativo na vaquinha <b>${g}</b> até ${u} e renova sozinho. Você pode cancelar quando quiser nos ajustes do Telegram.` : `✨ O Pari Plus está ativo para sempre na vaquinha <b>${g}</b>. Obrigado!`),
  noticePlus: (w) => `✨ <b>${w}</b> ativou o Pari Plus nesta vaquinha: recibos por foto, gastos em outras moedas e etiquetas próprias para todos.`,
  adminHint: "🧹 Para manter o grupo limpo posso apagar os comandos que respondo, mas preciso ser administrador só com a permissão «Apagar mensagens».",
  adminButton: "Me torne administrador",
  claimButton: (n) => `👋 Sou ${n}`,
  claimDone: (n, g) => `Pronto: agora você é ${n} na vaquinha ${g}`,
  claimTaken: "Este nome já está ligado a outra pessoa",
  claimAlready: "Você já faz parte desta vaquinha",
  claimFailed: "Não consigo te ligar: abra o Pari e escolha seu nome",
  listingAsk: "✨ Quer aparecer na página de apoiadores do Pari (também no README do GitHub)? Os valores nunca são mostrados.",
  listingUsername: (h) => `Sim, como @${h}`,
  listingName: (n) => `Sim, só como ${n}`,
  listingNo: "Não, obrigado",
  listingSaved: (c) => (c === "no" ? "Ok, você não vai aparecer. Pode mudar nos Ajustes." : "Pronto: você vai aparecer entre os apoiadores. Pode mudar nos Ajustes."),
};

const de: BotTexts = {
  shortDescription: "Gruppenausgaben ohne Rechnen teilen: wer bezahlt hat, wer schuldet, und ein Tipp, um quitt zu sein.",
  description:
    "Pari führt die gemeinsame Kasse deiner Gruppe: WG, Paar, Team, Reisen.\n\n➕ Ausgabe mit zwei Tipps erfassen\n🔁 Miete und Rechnungen wiederholen sich von selbst\n🧮 Smarter Ausgleich: so wenige Überweisungen wie möglich\n💸 Mit PayPal oder IBAN per Tipp bezahlen\n\nKeine Anmeldung, nichts herunterladen. Öffne Pari in deiner Gruppe und ihr seid quitt.",
  cmdPari: "Kasse dieser Gruppe öffnen",
  menuButton: "Öffnen",
  useApp: "Pari benutzt du in der App: tippe unten auf <b>Öffnen</b>.",
  openButton: "Pari öffnen",
  welcome: (n) =>
    `Hallo ${n}! Ich bin <b>Pari</b> 🪙\n\nIch führe die gemeinsame Kasse deiner Gruppen: Ausgaben, Anteile und wer wem was schuldet.\n\n<b>In einer Gruppe:</b> tippe <code>@PariCassaBot</code> in die Gruppe und dann auf „Pari öffnen“, oder öffne Pari hier und teile die Kasse in der Gruppe.`,
  openInChat: "Öffne die gemeinsame Kasse dieses Chats mit Pari.",
  inlineTitle: "Pari in diesem Chat öffnen",
  inlineDescription: "Die gemeinsame Kasse: Ausgaben, Anteile, wer wem schuldet",
  inviteCard: (g) => `🪙 <b>${g}</b> teilt Ausgaben mit Pari.\nTippe unten, um beizutreten.`,
  summaryCard: (g, t, l) => `🪙 <b>${g}</b>\nAusgaben diesen Monat: <b>${t}</b>\n\n<b>Um quitt zu sein:</b>\n${l.join("\n")}`,
  allEven: "Ihr seid quitt! ✨",
  expenseCard: (w, t, a, p) => `🧾 ${w} hat <b>${t}</b> hinzugefügt: ${a}, geteilt durch ${p} Personen.`,
  remindCard: (n, a, to) => `🔔 Freundliche Erinnerung für <b>${n}</b>: ${a} an ${to}, um quitt zu sein.`,
  remindDm: (f, g, a, to) => `🔔 ${f} erinnert dich: In <b>${g}</b> schuldest du ${to} ${a}.`,
  recurringDm: (g, t, a, s) => `🔁 In <b>${g}</b> wurde die wiederkehrende Ausgabe <b>${t}</b> (${a}) erfasst. Dein Anteil: ${s}.`,
  paymentDm: (f, a, g) => `💸 ${f} sagt, dass er/sie dir in <b>${g}</b> ${a} bezahlt hat. Öffne Pari zum Bestätigen.`,
  groupOpen: "🪙 Tippe auf «Pari öffnen», um die Kasse dieser Gruppe zu öffnen. Danach melde ich hier jede neue Ausgabe und jede Zahlung.",
  chatLinked: (g) => `✅ Diese Gruppe ist mit der Kasse <b>${g}</b> verbunden.\nAb jetzt melde ich hier jede neue Ausgabe und jede Zahlung.`,
  chatLinkFailed: "Ich konnte die Kasse nicht verbinden: Öffne sie in Pari und versuche es unter Einstellungen → Hinweise in der Gruppe erneut.",
  noticeExpense: (w, t, a, p, n) => `🧾 <b>${w}</b> hat <b>${t}</b> hinzugefügt: ${a}\nBezahlt von ${p} · geteilt durch ${n} ${n === 1 ? "Person" : "Personen"}`,
  noticeEdited: (w, t, b, a) => `✏️ <b>${w}</b> hat <b>${t}</b> geändert: ${b} → ${a}`,
  noticeDeleted: (w, t, a) => `🗑 <b>${w}</b> hat <b>${t}</b> gelöscht (${a})`,
  noticePayment: (f, to, a) => `💸 <b>${f}</b> hat <b>${to}</b> ${a} gezahlt`,
  noticeRecurring: (t, a, n) => `🔁 Automatisch hinzugefügt: <b>${t}</b>, ${a}, geteilt durch ${n} ${n === 1 ? "Person" : "Personen"}`,
  noticeKittyDeleted: (w, g) => `🗑 <b>${w}</b> hat die Kasse <b>${g}</b> gelöscht. Ich schreibe hier nicht mehr.`,
  noticePaymentCancelled: (w, f, to, a) => `↩️ <b>${w}</b> hat die Zahlung von ${a} von ${f} an ${to} storniert`,
  noticeOwes: (p, l) => `👉 Schulden ${p}: ${l}`,
  credits: (a, ig, gh) => `Erstellt von ${a} · <a href="${ig}">Instagram</a> · <a href="${gh}">GitHub</a>`,
  plusTitle: "Pari Plus",
  plusNoKitty: "Diese Kasse gibt es nicht mehr.",
  plusAlready: (g) => `✨ Die Kasse «${g}» hat Pari Plus schon für immer.`,
  plusOffer: (g) => `✨ <b>Pari Plus für «${g}»</b>\nBelegfotos, Ausgaben in anderen Währungen und eigene Etiketten, für die ganze Kasse (auch für alle, die sie über WhatsApp nutzen).\n\nDu musst in Telegram nicht Teil der Kasse sein: Wähle und zahle mit Sternen.`,
  plusMonthButton: "100 ⭐ im Monat",
  plusForeverButton: "300 ⭐ für immer",
  plusDescMonth: (g) => `Pari Plus für die Kasse «${g}» für einen Monat, verlängert sich selbst: Belege per Foto, Ausgaben in anderen Währungen, eigene Etiketten. Für die ganze Gruppe.`,
  plusDescForever: (g) => `Pari Plus für immer für die Kasse «${g}»: Belege per Foto, Ausgaben in anderen Währungen, eigene Etiketten. Für die ganze Gruppe.`,
  tipDesc: "Danke! Du hilfst, dass Pari für alle kostenlos bleibt. Du bekommst das Abzeichen ✨ Unterstützer.",
  payRefused: "Diese Zahlung ist nicht mehr gültig. Öffne Pari erneut und versuche es noch einmal.",
  thanksTip: "☕ Danke für den Kaffee! Du hast jetzt das Abzeichen ✨ Unterstützer in all deinen Kassen.",
  thanksPlus: (g, u) => (u ? `✨ Pari Plus ist für die Kasse <b>${g}</b> bis ${u} aktiv und verlängert sich selbst. Du kannst es jederzeit in den Telegram-Einstellungen kündigen.` : `✨ Pari Plus ist für die Kasse <b>${g}</b> für immer aktiv. Danke!`),
  noticePlus: (w) => `✨ <b>${w}</b> hat Pari Plus für diese Kasse aktiviert: Belege per Foto, Ausgaben in anderen Währungen und eigene Etiketten für alle.`,
  adminHint: "🧹 Damit die Gruppe aufgeräumt bleibt, kann ich die Befehle löschen, auf die ich antworte. Dafür muss ich Admin sein, nur mit dem Recht «Nachrichten löschen».",
  adminButton: "Mach mich zum Admin",
  claimButton: (n) => `👋 Ich bin ${n}`,
  claimDone: (n, g) => `Erledigt: du bist jetzt ${n} in der Kasse ${g}`,
  claimTaken: "Dieser Name ist schon mit jemand anderem verbunden",
  claimAlready: "Du bist schon in dieser Kasse",
  claimFailed: "Ich kann dich nicht verbinden: öffne Pari und wähle deinen Namen",
  listingAsk: "✨ Möchtest du auf der Unterstützer-Seite von Pari erscheinen (auch im README auf GitHub)? Beträge werden nie gezeigt.",
  listingUsername: (h) => `Ja, als @${h}`,
  listingName: (n) => `Ja, nur als ${n}`,
  listingNo: "Nein, danke",
  listingSaved: (c) => (c === "no" ? "Ok, du erscheinst nicht. Du kannst es in den Einstellungen ändern." : "Erledigt: du erscheinst bei den Unterstützern. Du kannst es in den Einstellungen ändern."),
};

const fr: BotTexts = {
  shortDescription: "Partagez les dépenses du groupe sans calcul : qui a payé, qui doit, et un geste pour être quittes.",
  description:
    "Pari tient la cagnotte de ton groupe : coloc, couple, équipe, voyages.\n\n➕ Ajoute une dépense en deux gestes\n🔁 Loyer et factures qui se répètent tout seuls\n🧮 Règlement intelligent : le moins de virements possible\n💸 Paie par PayPal ou IBAN en un geste\n\nSans inscription, rien à télécharger. Ouvre Pari depuis ton groupe et vous êtes quittes.",
  cmdPari: "Ouvrir la cagnotte de ce groupe",
  menuButton: "Ouvrir",
  useApp: "Pari s'utilise dans l'app : touche <b>Ouvrir</b> ci-dessous.",
  openButton: "Ouvrir Pari",
  welcome: (n) =>
    `Salut ${n} ! Je suis <b>Pari</b> 🪙\n\nJe tiens la cagnotte de tes groupes : dépenses, parts et qui doit quoi à qui.\n\n<b>Dans un groupe :</b> tape <code>@PariCassaBot</code> dans le groupe puis « Ouvrir Pari », ou ouvre Pari ici et partage la cagnotte dans le groupe.`,
  openInChat: "Ouvre la cagnotte de cette discussion avec Pari.",
  inlineTitle: "Ouvrir Pari ici",
  inlineDescription: "La cagnotte : dépenses, parts et qui doit quoi",
  inviteCard: (g) => `🪙 <b>${g}</b> utilise Pari pour partager les dépenses.\nTouche ci-dessous pour rejoindre.`,
  summaryCard: (g, t, l) => `🪙 <b>${g}</b>\nDépenses du mois : <b>${t}</b>\n\n<b>Pour être quittes :</b>\n${l.join("\n")}`,
  allEven: "Vous êtes quittes ! ✨",
  expenseCard: (w, t, a, p) => `🧾 ${w} a ajouté <b>${t}</b> : ${a}, partagé entre ${p} personnes.`,
  remindCard: (n, a, to) => `🔔 Petit rappel pour <b>${n}</b> : ${a} à ${to} pour être quittes.`,
  remindDm: (f, g, a, to) => `🔔 ${f} te rappelle que dans <b>${g}</b> tu dois ${a} à ${to}.`,
  recurringDm: (g, t, a, s) => `🔁 La dépense récurrente <b>${t}</b> (${a}) a été ajoutée dans <b>${g}</b>. Ta part : ${s}.`,
  paymentDm: (f, a, g) => `💸 ${f} dit t'avoir payé ${a} dans <b>${g}</b>. Ouvre Pari pour confirmer.`,
  groupOpen: "🪙 Touche « Ouvrir Pari » pour ouvrir la cagnotte de ce groupe. Ensuite je signale ici chaque nouvelle dépense et chaque paiement.",
  chatLinked: (g) => `✅ Ce groupe est lié à la cagnotte <b>${g}</b>.\nDésormais je signale ici chaque nouvelle dépense et chaque paiement.`,
  chatLinkFailed: "Je n'ai pas pu lier la cagnotte : ouvre-la dans Pari et réessaie depuis Réglages → Avis dans le groupe.",
  noticeExpense: (w, t, a, p, n) => `🧾 <b>${w}</b> a ajouté <b>${t}</b> : ${a}\nPayé par ${p} · partagé entre ${n} ${n === 1 ? "personne" : "personnes"}`,
  noticeEdited: (w, t, b, a) => `✏️ <b>${w}</b> a modifié <b>${t}</b> : ${b} → ${a}`,
  noticeDeleted: (w, t, a) => `🗑 <b>${w}</b> a supprimé <b>${t}</b> (${a})`,
  noticePayment: (f, to, a) => `💸 <b>${f}</b> a payé ${a} à <b>${to}</b>`,
  noticeRecurring: (t, a, n) => `🔁 Ajouté automatiquement : <b>${t}</b>, ${a}, partagé entre ${n} ${n === 1 ? "personne" : "personnes"}`,
  noticeKittyDeleted: (w, g) => `🗑 <b>${w}</b> a supprimé la cagnotte <b>${g}</b>. Je n'écrirai plus ici.`,
  noticePaymentCancelled: (w, f, to, a) => `↩️ <b>${w}</b> a annulé le paiement de ${a} de ${f} à ${to}`,
  noticeOwes: (p, l) => `👉 Doivent à ${p} : ${l}`,
  credits: (a, ig, gh) => `Créé par ${a} · <a href="${ig}">Instagram</a> · <a href="${gh}">GitHub</a>`,
  plusTitle: "Pari Plus",
  plusNoKitty: "Cette cagnotte n'existe plus.",
  plusAlready: (g) => `✨ La cagnotte «${g}» a déjà Pari Plus pour toujours.`,
  plusOffer: (g) => `✨ <b>Pari Plus pour «${g}»</b>\nTickets en photo, dépenses en d'autres devises et étiquettes perso, pour toute la cagnotte (y compris ceux qui l'utilisent depuis WhatsApp).\n\nPas besoin d'être dans la cagnotte sur Telegram : choisis et paie en Étoiles.`,
  plusMonthButton: "100 ⭐ par mois",
  plusForeverButton: "300 ⭐ pour toujours",
  plusDescMonth: (g) => `Pari Plus pour la cagnotte « ${g} » pendant un mois, renouvelé automatiquement : tickets en photo, dépenses dans d'autres devises, étiquettes personnalisées. Pour tout le groupe.`,
  plusDescForever: (g) => `Pari Plus pour toujours sur la cagnotte « ${g} » : tickets en photo, dépenses dans d'autres devises, étiquettes personnalisées. Pour tout le groupe.`,
  tipDesc: "Merci ! Tu aides Pari à rester gratuit pour tous. Tu reçois le badge ✨ Soutien.",
  payRefused: "Ce paiement n'est plus valable. Rouvre Pari et réessaie.",
  thanksTip: "☕ Merci pour le café ! Tu as maintenant le badge ✨ Soutien dans toutes tes cagnottes.",
  thanksPlus: (g, u) => (u ? `✨ Pari Plus est actif sur la cagnotte <b>${g}</b> jusqu'au ${u} et se renouvelle automatiquement. Tu peux l'annuler à tout moment dans les réglages de Telegram.` : `✨ Pari Plus est actif pour toujours sur la cagnotte <b>${g}</b>. Merci !`),
  noticePlus: (w) => `✨ <b>${w}</b> a activé Pari Plus pour cette cagnotte : tickets en photo, dépenses dans d'autres devises et étiquettes personnalisées pour tous.`,
  adminHint: "🧹 Pour garder le groupe propre, je peux supprimer les commandes auxquelles je réponds, mais je dois être administrateur avec le seul droit « Supprimer des messages ».",
  adminButton: "Fais-moi administrateur",
  claimButton: (n) => `👋 Je suis ${n}`,
  claimDone: (n, g) => `C'est fait : tu es maintenant ${n} dans la cagnotte ${g}`,
  claimTaken: "Ce nom est déjà lié à quelqu'un d'autre",
  claimAlready: "Tu fais déjà partie de cette cagnotte",
  claimFailed: "Je n'arrive pas à te lier : ouvre Pari et choisis ton nom",
  listingAsk: "✨ Veux-tu apparaître sur la page des soutiens de Pari (aussi dans le README sur GitHub) ? Les montants ne sont jamais affichés.",
  listingUsername: (h) => `Oui, en tant que @${h}`,
  listingName: (n) => `Oui, seulement en tant que ${n}`,
  listingNo: "Non, merci",
  listingSaved: (c) => (c === "no" ? "D'accord, tu n'apparaîtras pas. Tu peux changer dans les Réglages." : "C'est fait : tu apparaîtras parmi les soutiens. Tu peux changer dans les Réglages."),
};

export const TEXTS: Record<Lang, BotTexts> = { it, en, es, pt, de, fr };
