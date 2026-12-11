// Texts the bot sends in chats, in every supported language.
import type { Lang } from "../../shared/types";

export interface BotTexts {
  shortDescription: string;
  description: string;
  cmdStart: string;
  cmdPari: string;
  menuButton: string;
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
  credits: (author: string, url: string) => string;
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
    "Pari tiene la cassa comune del tuo gruppo: casa, coppia, squadra, viaggi.\n\n• Aggiungi una spesa in due tocchi\n• Affitto e bollette che si ripetono da soli\n• Saldo intelligente: il minor numero di bonifici\n• Paghi con PayPal o IBAN in un tocco\n\nNiente registrazioni, niente app da scaricare. Apri Pari dal tuo gruppo e siete pari.",
  cmdStart: "Apri Pari",
  cmdPari: "Apri la cassa di questo gruppo",
  menuButton: "Pari",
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
  credits: (a, u) => `Creato da <a href="${u}">${a}</a>`,
};

const en: BotTexts = {
  shortDescription: "Split group expenses with no maths: who paid, who owes, and one tap to get even.",
  description:
    "Pari keeps your group's shared kitty: home, couple, team, trips.\n\n• Add an expense in two taps\n• Rent and bills that repeat on their own\n• Smart settle: the fewest transfers possible\n• Pay by PayPal or IBAN in one tap\n\nNo sign-up, nothing to download. Open Pari from your group and you're even.",
  cmdStart: "Open Pari",
  cmdPari: "Open this group's kitty",
  menuButton: "Pari",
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
  credits: (a, u) => `Made by <a href="${u}">${a}</a>`,
};

const es: BotTexts = {
  shortDescription: "Dividid los gastos del grupo sin cuentas: quién pagó, quién debe y un toque para quedar en paz.",
  description:
    "Pari lleva el bote común de tu grupo: casa, pareja, equipo, viajes.\n\n• Añade un gasto en dos toques\n• Alquiler y facturas que se repiten solos\n• Saldo inteligente: el menor número de transferencias\n• Paga con PayPal o IBAN en un toque\n\nSin registros, nada que descargar. Abre Pari desde tu grupo y quedáis en paz.",
  cmdStart: "Abrir Pari",
  cmdPari: "Abrir el bote de este grupo",
  menuButton: "Pari",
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
  credits: (a, u) => `Creado por <a href="${u}">${a}</a>`,
};

const pt: BotTexts = {
  shortDescription: "Dividam as despesas do grupo sem contas: quem pagou, quem deve e um toque para ficar quite.",
  description:
    "Pari cuida da vaquinha do seu grupo: casa, casal, time, viagens.\n\n• Adicione uma despesa em dois toques\n• Aluguel e contas que se repetem sozinhos\n• Acerto inteligente: o menor número de transferências\n• Pague com PayPal ou IBAN em um toque\n\nSem cadastro, nada para baixar. Abra o Pari no seu grupo e fiquem quites.",
  cmdStart: "Abrir Pari",
  cmdPari: "Abrir a vaquinha deste grupo",
  menuButton: "Pari",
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
  credits: (a, u) => `Criado por <a href="${u}">${a}</a>`,
};

const de: BotTexts = {
  shortDescription: "Gruppenausgaben ohne Rechnen teilen: wer bezahlt hat, wer schuldet, und ein Tipp, um quitt zu sein.",
  description:
    "Pari führt die gemeinsame Kasse deiner Gruppe: WG, Paar, Team, Reisen.\n\n• Ausgabe mit zwei Tipps erfassen\n• Miete und Rechnungen wiederholen sich von selbst\n• Smarter Ausgleich: so wenige Überweisungen wie möglich\n• Mit PayPal oder IBAN per Tipp bezahlen\n\nKeine Anmeldung, nichts herunterladen. Öffne Pari in deiner Gruppe und ihr seid quitt.",
  cmdStart: "Pari öffnen",
  cmdPari: "Kasse dieser Gruppe öffnen",
  menuButton: "Pari",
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
  credits: (a, u) => `Erstellt von <a href="${u}">${a}</a>`,
};

const fr: BotTexts = {
  shortDescription: "Partagez les dépenses du groupe sans calcul : qui a payé, qui doit, et un geste pour être quittes.",
  description:
    "Pari tient la cagnotte de ton groupe : coloc, couple, équipe, voyages.\n\n• Ajoute une dépense en deux gestes\n• Loyer et factures qui se répètent tout seuls\n• Règlement intelligent : le moins de virements possible\n• Paie par PayPal ou IBAN en un geste\n\nSans inscription, rien à télécharger. Ouvre Pari depuis ton groupe et vous êtes quittes.",
  cmdStart: "Ouvrir Pari",
  cmdPari: "Ouvrir la cagnotte de ce groupe",
  menuButton: "Pari",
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
  credits: (a, u) => `Créé par <a href="${u}">${a}</a>`,
};

export const TEXTS: Record<Lang, BotTexts> = { it, en, es, pt, de, fr };
