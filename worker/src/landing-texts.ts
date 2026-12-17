// Words of the public page (see landing.ts), in Pari's six languages.

import type { Lang } from "../../shared/types";

export interface LandingText {
  title: string;
  description: string;
  how: string;
  code: string;
  h1: string;
  sub: string;
  name: string;
  namePh: string;
  note: string;
  start: string;
  openTelegram: string;
  already: string;
  addH: string;
  addP: [string, string];
  settleH: string;
  settleP: [string, string];
  whereH: string;
  telegram: [string, string, string];
  whatsapp: [string, string, string];
  both: string;
  freeH: string;
  /** {github} becomes the link to the source code */
  freeP: string;
  plusH: string;
  /** {month} and {forever} are the prices in Stars */
  plusP: string;
  by: string;
  supporters: string;
  languages: string;
  notAffiliated: string;
  alt: { group: string; expense: string; settle: string };
}

export const LANDING: Record<Lang, LandingText> = {
  it: {
    title: "Pari: la cassa comune del gruppo su Telegram e WhatsApp",
    description: "Dividi le spese con coinquilini, amici e compagni di viaggio su Telegram e WhatsApp. Pari dice chi deve a chi, con il minor numero di pagamenti. Gratis, senza registrazione.",
    how: "Come funziona",
    code: "Codice",
    h1: "La cassa comune del gruppo",
    sub: "Spese, quote e chi deve a chi, per i tuoi gruppi Telegram e WhatsApp. Niente registrazioni, niente app da scaricare.",
    name: "Come ti chiami?",
    namePh: "Il tuo nome",
    note: "Niente account né password: Pari si ricorda di questo dispositivo.",
    start: "Inizia",
    openTelegram: "Apri in Telegram",
    already: "Usi già Pari? Entra",
    addH: "Aggiungi una spesa in due tocchi",
    addP: ["Scrivi quanto, scegli chi ha pagato. Pari la divide in parti uguali, per quote o per importi esatti.", "Affitto e bollette si ripetono da soli ogni mese."],
    settleH: "Due pagamenti invece di sei",
    settleP: ["Succede in questa cassa d'esempio: Pari cerca il minor numero di bonifici per tornare pari.", "Paghi con PayPal.me, Revolut.me o un IBAN da copiare, e chi riceve conferma. Se qualcuno si dimentica, c'è un promemoria gentile."],
    whereH: "Funziona dove il gruppo c'è già",
    telegram: ["Nel gruppo scrivi <b>@{bot}</b> e tocca «Apri Pari».", "Chi la apre entra nella stessa cassa.", "Se aggiungi il bot al gruppo, avvisa tutti a ogni spesa."],
    whatsapp: ["Crea la cassa qui, dal browser, e condividi il link nel gruppo.", "Ognuno sceglie il suo nome ed entra.", "Dopo ogni spesa il messaggio per il gruppo è già pronto."],
    both: "Nella stessa cassa possono stare persone da Telegram e dal browser.",
    freeH: "Gratis, e il codice è pubblico",
    freeP: "Per coinquilini, coppie, squadre e viaggi. In sei lingue, con la cronologia completa e la possibilità di annullare. Il codice è su {github}, con licenza AGPL.",
    plusH: "Pari Plus, se ti serve di più",
    plusP: "Spese in altre valute, etichette personalizzate e lettura dello scontrino da una foto. Lo attiva una persona e vale per tutta la cassa: {month} Stelle di Telegram al mese, o {forever} una volta sola.",
    by: "creato da",
    supporters: "Sostenitori",
    languages: "Lingue",
    notAffiliated: "Pari non è affiliato a Telegram né a WhatsApp. Nomi e loghi appartengono ai rispettivi proprietari.",
    alt: {
      group: "Una cassa in Pari: quanto ti devono e l'affitto che si ripete ogni mese",
      expense: "Una nuova spesa in Pari: bolletta della luce da 84,60 euro",
      settle: "Salda i conti in Pari: 2 pagamenti invece di 6 chiudono tutto",
    },
  },
  en: {
    title: "Pari: split group expenses on Telegram and WhatsApp",
    description: "Share expenses with flatmates, friends and travel mates on Telegram and WhatsApp. Pari says who owes whom, with the fewest payments. Free, no sign-up.",
    how: "How it works",
    code: "Code",
    h1: "Your group's shared kitty",
    sub: "Expenses, shares and who owes whom, for your Telegram and WhatsApp groups. No sign-up and nothing to download.",
    name: "What's your name?",
    namePh: "Your name",
    note: "No account, no password: Pari remembers this device.",
    start: "Get started",
    openTelegram: "Open in Telegram",
    already: "Already using Pari? Sign in",
    addH: "Add an expense in two taps",
    addP: ["Type how much, pick who paid. Pari splits it equally, by shares or by exact amounts.", "Rent and bills repeat on their own every month."],
    settleH: "Two payments instead of six",
    settleP: ["That's what happens in this example kitty: Pari looks for the fewest transfers that make everyone even.", "Pay with PayPal.me, Revolut.me or an IBAN to copy, and the receiver confirms. If someone forgets, there's a gentle reminder."],
    whereH: "It works where your group already is",
    telegram: ["In the group, type <b>@{bot}</b> and tap “Open Pari”.", "Everyone who opens it joins the same kitty.", "Add the bot to the group and it tells everyone about each expense."],
    whatsapp: ["Create the kitty here, in your browser, and share its link in the group.", "Everyone picks their name and joins.", "After each expense, the message for the group is ready to send."],
    both: "Telegram and browser users can share the same kitty.",
    freeH: "Free, with public source code",
    freeP: "For flatmates, couples, teams and trips. In six languages, with a full history and undo. The code is on {github}, under the AGPL license.",
    plusH: "Pari Plus, if you need more",
    plusP: "Expenses in other currencies, labels of your own and receipts read from a photo. One person turns it on and the whole kitty gets it: {month} Telegram Stars a month, or {forever} just once.",
    by: "made by",
    supporters: "Supporters",
    languages: "Languages",
    notAffiliated: "Pari is not affiliated with Telegram or WhatsApp. Names and logos belong to their respective owners.",
    alt: {
      group: "A kitty in Pari: how much you are owed and the rent that repeats every month",
      expense: "A new expense in Pari: an electricity bill of 84.60 euros",
      settle: "Settling up in Pari: 2 payments instead of 6 close everything",
    },
  },
  es: {
    title: "Pari: divide los gastos del grupo en Telegram y WhatsApp",
    description: "Comparte gastos con compañeros de piso, amigos y viajes en Telegram y WhatsApp. Pari dice quién debe a quién, con el menor número de pagos. Gratis y sin registro.",
    how: "Cómo funciona",
    code: "Código",
    h1: "El bote común del grupo",
    sub: "Gastos, partes y quién debe a quién, para tus grupos de Telegram y WhatsApp. Sin registro y sin descargar nada.",
    name: "¿Cómo te llamas?",
    namePh: "Tu nombre",
    note: "Sin cuenta ni contraseña: Pari recuerda este dispositivo.",
    start: "Empezar",
    openTelegram: "Abrir en Telegram",
    already: "¿Ya usas Pari? Entra",
    addH: "Añade un gasto en dos toques",
    addP: ["Escribe cuánto y elige quién ha pagado. Pari lo divide a partes iguales, por partes o por importes exactos.", "El alquiler y las facturas se repiten solos cada mes."],
    settleH: "Dos pagos en lugar de seis",
    settleP: ["Es lo que pasa en este bote de ejemplo: Pari busca el menor número de transferencias para quedar en paz.", "Pagas con PayPal.me, Revolut.me o un IBAN para copiar, y quien recibe confirma. Si alguien se olvida, hay un recordatorio amable."],
    whereH: "Funciona donde ya está tu grupo",
    telegram: ["En el grupo escribe <b>@{bot}</b> y toca «Abrir Pari».", "Quien lo abre entra en el mismo bote.", "Si añades el bot al grupo, avisa a todos de cada gasto."],
    whatsapp: ["Crea el bote aquí, desde el navegador, y comparte el enlace en el grupo.", "Cada uno elige su nombre y entra.", "Después de cada gasto, el mensaje para el grupo ya está listo."],
    both: "En el mismo bote puede haber personas de Telegram y del navegador.",
    freeH: "Gratis y con código público",
    freeP: "Para compañeros de piso, parejas, equipos y viajes. En seis idiomas, con historial completo y opción de deshacer. El código está en {github}, con licencia AGPL.",
    plusH: "Pari Plus, si necesitas más",
    plusP: "Gastos en otras monedas, etiquetas propias y lectura del ticket desde una foto. Lo activa una persona y vale para todo el bote: {month} Estrellas de Telegram al mes, o {forever} una sola vez.",
    by: "creado por",
    supporters: "Mecenas",
    languages: "Idiomas",
    notAffiliated: "Pari no está afiliado a Telegram ni a WhatsApp. Los nombres y logotipos pertenecen a sus respectivos propietarios.",
    alt: {
      group: "Un bote en Pari: cuánto te deben y el alquiler que se repite cada mes",
      expense: "Un gasto nuevo en Pari: factura de la luz de 84,60 euros",
      settle: "Saldar cuentas en Pari: 2 pagos en lugar de 6 lo cierran todo",
    },
  },
  pt: {
    title: "Pari: divida as despesas do grupo no Telegram e no WhatsApp",
    description: "Divida despesas com quem mora, viaja ou joga com você, no Telegram e no WhatsApp. O Pari diz quem deve a quem, com o menor número de pagamentos. Grátis e sem cadastro.",
    how: "Como funciona",
    code: "Código",
    h1: "A vaquinha do seu grupo",
    sub: "Despesas, partes e quem deve a quem, para os seus grupos do Telegram e do WhatsApp. Sem cadastro e sem baixar nada.",
    name: "Como você se chama?",
    namePh: "Seu nome",
    note: "Sem conta nem senha: o Pari lembra deste aparelho.",
    start: "Começar",
    openTelegram: "Abrir no Telegram",
    already: "Já usa o Pari? Entre",
    addH: "Adicione uma despesa em dois toques",
    addP: ["Digite quanto foi e escolha quem pagou. O Pari divide em partes iguais, por cotas ou por valores exatos.", "Aluguel e contas se repetem sozinhos todo mês."],
    settleH: "Dois pagamentos em vez de seis",
    settleP: ["É o que acontece nesta vaquinha de exemplo: o Pari busca o menor número de transferências para deixar todo mundo quite.", "Você paga com PayPal.me, Revolut.me ou um IBAN para copiar, e quem recebe confirma. Se alguém esquecer, há um lembrete gentil."],
    whereH: "Funciona onde o grupo já está",
    telegram: ["No grupo, escreva <b>@{bot}</b> e toque em «Abrir Pari».", "Quem abre entra na mesma vaquinha.", "Se você adicionar o bot ao grupo, ele avisa todos a cada despesa."],
    whatsapp: ["Crie a vaquinha aqui, no navegador, e compartilhe o link no grupo.", "Cada um escolhe seu nome e entra.", "Depois de cada despesa, a mensagem para o grupo já está pronta."],
    both: "Na mesma vaquinha podem estar pessoas do Telegram e do navegador.",
    freeH: "Grátis e com código público",
    freeP: "Para quem divide casa, casais, times e viagens. Em seis idiomas, com histórico completo e opção de desfazer. O código está no {github}, com licença AGPL.",
    plusH: "Pari Plus, se você precisar de mais",
    plusP: "Despesas em outras moedas, etiquetas próprias e leitura do recibo por foto. Uma pessoa ativa e vale para toda a vaquinha: {month} Estrelas do Telegram por mês, ou {forever} uma única vez.",
    by: "criado por",
    supporters: "Apoiadores",
    languages: "Idiomas",
    notAffiliated: "O Pari não é afiliado ao Telegram nem ao WhatsApp. Nomes e logotipos pertencem aos respectivos donos.",
    alt: {
      group: "Uma vaquinha no Pari: quanto devem a você e o aluguel que se repete todo mês",
      expense: "Uma nova despesa no Pari: conta de luz de 84,60 euros",
      settle: "Acertar contas no Pari: 2 pagamentos em vez de 6 resolvem tudo",
    },
  },
  de: {
    title: "Pari: Gruppenausgaben in Telegram und WhatsApp teilen",
    description: "Teile Ausgaben mit WG, Freunden und Reisegruppe in Telegram und WhatsApp. Pari zeigt, wer wem was schuldet, mit möglichst wenigen Zahlungen. Kostenlos, ohne Anmeldung.",
    how: "So funktioniert's",
    code: "Code",
    h1: "Die Kasse für eure Gruppe",
    sub: "Ausgaben, Anteile und wer wem was schuldet, für deine Telegram- und WhatsApp-Gruppen. Ohne Anmeldung, ohne Download.",
    name: "Wie heißt du?",
    namePh: "Dein Name",
    note: "Kein Konto, kein Passwort: Pari merkt sich dieses Gerät.",
    start: "Los geht's",
    openTelegram: "In Telegram öffnen",
    already: "Du nutzt Pari schon? Anmelden",
    addH: "Eine Ausgabe in zwei Tipps",
    addP: ["Betrag eingeben, auswählen, wer bezahlt hat. Pari teilt gleichmäßig, nach Anteilen oder nach genauen Beträgen.", "Miete und Rechnungen wiederholen sich jeden Monat von selbst."],
    settleH: "Zwei Zahlungen statt sechs",
    settleP: ["So ist es in dieser Beispielkasse: Pari sucht die wenigsten Überweisungen, bis alle quitt sind.", "Du zahlst mit PayPal.me, Revolut.me oder einer IBAN zum Kopieren, und wer das Geld bekommt, bestätigt. Vergisst es jemand, gibt es eine freundliche Erinnerung."],
    whereH: "Läuft dort, wo eure Gruppe schon ist",
    telegram: ["Schreib in der Gruppe <b>@{bot}</b> und tippe auf «Pari öffnen».", "Wer es öffnet, ist in derselben Kasse.", "Fügst du den Bot zur Gruppe hinzu, meldet er allen jede Ausgabe."],
    whatsapp: ["Erstelle die Kasse hier im Browser und teile den Link in der Gruppe.", "Alle wählen ihren Namen und sind dabei.", "Nach jeder Ausgabe ist die Nachricht für die Gruppe schon fertig."],
    both: "In derselben Kasse können Leute aus Telegram und aus dem Browser sein.",
    freeH: "Kostenlos, mit offenem Quellcode",
    freeP: "Für WGs, Paare, Teams und Reisen. In sechs Sprachen, mit vollständigem Verlauf und Rückgängig-Funktion. Der Code liegt auf {github}, unter der AGPL-Lizenz.",
    plusH: "Pari Plus, wenn du mehr brauchst",
    plusP: "Ausgaben in anderen Währungen, eigene Etiketten und Belege, die per Foto gelesen werden. Eine Person aktiviert es und es gilt für die ganze Kasse: {month} Telegram-Sterne im Monat oder einmalig {forever}.",
    by: "erstellt von",
    supporters: "Unterstützer",
    languages: "Sprachen",
    notAffiliated: "Pari steht in keiner Verbindung zu Telegram oder WhatsApp. Namen und Logos gehören ihren jeweiligen Inhabern.",
    alt: {
      group: "Eine Kasse in Pari: was man dir schuldet und die Miete, die sich jeden Monat wiederholt",
      expense: "Eine neue Ausgabe in Pari: Stromrechnung über 84,60 Euro",
      settle: "Ausgleichen in Pari: 2 statt 6 Zahlungen gleichen alles aus",
    },
  },
  fr: {
    title: "Pari : partage les dépenses du groupe sur Telegram et WhatsApp",
    description: "Partage les dépenses en coloc, entre amis ou en voyage sur Telegram et WhatsApp. Pari dit qui doit quoi à qui, avec le moins de paiements possible. Gratuit, sans inscription.",
    how: "Comment ça marche",
    code: "Code",
    h1: "La cagnotte commune du groupe",
    sub: "Dépenses, parts et qui doit quoi à qui, pour tes groupes Telegram et WhatsApp. Sans inscription, sans rien à télécharger.",
    name: "Comment tu t'appelles ?",
    namePh: "Ton prénom",
    note: "Ni compte ni mot de passe : Pari se souvient de cet appareil.",
    start: "Commencer",
    openTelegram: "Ouvrir dans Telegram",
    already: "Tu utilises déjà Pari ? Connecte-toi",
    addH: "Ajoute une dépense en deux gestes",
    addP: ["Écris combien, choisis qui a payé. Pari partage à parts égales, par parts ou par montants exacts.", "Le loyer et les factures se répètent tout seuls chaque mois."],
    settleH: "Deux paiements au lieu de six",
    settleP: ["C'est ce qui se passe dans cette cagnotte d'exemple : Pari cherche le moins de virements possible pour que tout le monde soit quitte.", "Tu paies avec PayPal.me, Revolut.me ou un IBAN à copier, et la personne qui reçoit confirme. Si quelqu'un oublie, il y a un petit rappel."],
    whereH: "Là où ton groupe est déjà",
    telegram: ["Dans le groupe, écris <b>@{bot}</b> et touche « Ouvrir Pari ».", "Ceux qui l'ouvrent entrent dans la même cagnotte.", "Si tu ajoutes le bot au groupe, il prévient tout le monde à chaque dépense."],
    whatsapp: ["Crée la cagnotte ici, dans ton navigateur, et partage le lien dans le groupe.", "Chacun choisit son prénom et entre.", "Après chaque dépense, le message pour le groupe est déjà prêt."],
    both: "Une même cagnotte peut réunir des personnes sur Telegram et dans le navigateur.",
    freeH: "Gratuit, avec un code public",
    freeP: "Pour les colocs, les couples, les équipes et les voyages. En six langues, avec l'historique complet et la possibilité d'annuler. Le code est sur {github}, sous licence AGPL.",
    plusH: "Pari Plus, s'il t'en faut plus",
    plusP: "Dépenses dans d'autres devises, étiquettes personnalisées et lecture du ticket à partir d'une photo. Une personne l'active et toute la cagnotte en profite : {month} Étoiles Telegram par mois, ou {forever} une seule fois.",
    by: "créé par",
    supporters: "Soutiens",
    languages: "Langues",
    notAffiliated: "Pari n'est affilié ni à Telegram ni à WhatsApp. Les noms et logos appartiennent à leurs propriétaires respectifs.",
    alt: {
      group: "Une cagnotte dans Pari : ce qu'on te doit et le loyer qui se répète chaque mois",
      expense: "Une nouvelle dépense dans Pari : facture d'électricité de 84,60 euros",
      settle: "Régler les comptes dans Pari : 2 paiements au lieu de 6 règlent tout",
    },
  },
};
