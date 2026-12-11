// The four-step visual tutorial: card titles and texts, used as photo captions by the bot and as
// alt text in the app. The pictures themselves are in web/public/tutorial/<lang>/step<n>.jpg.

import type { Lang } from "./types";

export const TUTORIAL_STEPS = 4;

export interface TutorialText {
  steps: { title: string; text: string }[];
  next: string;
  back: string;
  addToGroup: string;
  help: string;
}

export const TUTORIAL: Record<Lang, TutorialText> = {
  it: {
    steps: [
      { title: "Il gruppo 👥", text: "Pari vive in un gruppo Telegram: casa, viaggio, calcetto. Creane uno o usa quello che avete già." },
      { title: "Aggiungi Pari 🤖", text: "Aggiungi @PariCassaBot al gruppo come amministratore: avviserà tutti a ogni spesa e terrà pulita la chat." },
      { title: "Crea la cassa 🪙", text: "Nel gruppo tocca «Apri Pari» → Nuova cassa. Niente nomi da scrivere: gli altri entrano da soli dallo stesso pulsante." },
      { title: "Spese e saldo 🧾", text: "Una spesa in due tocchi: chi deve pagare viene taggato. Poi «Salda i conti» dice chi dà cosa a chi, con PayPal e Revolut pronti." },
    ],
    next: "Avanti ▶",
    back: "◀ Indietro",
    addToGroup: "➕ Aggiungi Pari a un gruppo",
    help: "Come funziona",
  },
  en: {
    steps: [
      { title: "The group 👥", text: "Pari lives in a Telegram group: home, trip, five-a-side. Create one or use the one you already have." },
      { title: "Add Pari 🤖", text: "Add @PariCassaBot to the group as an admin: it tells everyone about each expense and keeps the chat tidy." },
      { title: "Create the kitty 🪙", text: "In the group tap «Open Pari» → New kitty. No names to type: the others join by themselves from the same button." },
      { title: "Expenses and settling 🧾", text: "An expense in two taps: whoever owes gets tagged. Then «Settle up» says who gives what to whom, with PayPal and Revolut ready." },
    ],
    next: "Next ▶",
    back: "◀ Back",
    addToGroup: "➕ Add Pari to a group",
    help: "How it works",
  },
  es: {
    steps: [
      { title: "El grupo 👥", text: "Pari vive en un grupo de Telegram: piso, viaje, fútbol. Crea uno o usa el que ya tenéis." },
      { title: "Añade Pari 🤖", text: "Añade @PariCassaBot al grupo como administrador: avisará a todos de cada gasto y mantendrá el chat limpio." },
      { title: "Crea el bote 🪙", text: "En el grupo toca «Abrir Pari» → Nuevo bote. Sin escribir nombres: los demás entran solos desde el mismo botón." },
      { title: "Gastos y saldo 🧾", text: "Un gasto en dos toques: quien debe pagar recibe una mención. Luego «Saldar cuentas» dice quién da qué a quién, con PayPal y Revolut listos." },
    ],
    next: "Siguiente ▶",
    back: "◀ Atrás",
    addToGroup: "➕ Añadir Pari a un grupo",
    help: "Cómo funciona",
  },
  pt: {
    steps: [
      { title: "O grupo 👥", text: "O Pari vive num grupo do Telegram: casa, viagem, futebol. Crie um ou use o que vocês já têm." },
      { title: "Adicione o Pari 🤖", text: "Adicione @PariCassaBot ao grupo como administrador: ele avisa todos a cada despesa e mantém o chat limpo." },
      { title: "Crie a vaquinha 🪙", text: "No grupo toque em «Abrir Pari» → Nova vaquinha. Sem digitar nomes: os outros entram sozinhos pelo mesmo botão." },
      { title: "Despesas e acerto 🧾", text: "Uma despesa em dois toques: quem deve pagar é marcado. Depois «Acertar contas» diz quem dá quanto a quem, com PayPal e Revolut prontos." },
    ],
    next: "Avançar ▶",
    back: "◀ Voltar",
    addToGroup: "➕ Adicionar o Pari a um grupo",
    help: "Como funciona",
  },
  de: {
    steps: [
      { title: "Die Gruppe 👥", text: "Pari lebt in einer Telegram-Gruppe: WG, Reise, Fußball. Erstelle eine oder nimm eure bestehende." },
      { title: "Pari hinzufügen 🤖", text: "Füge @PariCassaBot als Admin zur Gruppe hinzu: Er meldet jede Ausgabe und hält den Chat aufgeräumt." },
      { title: "Kasse erstellen 🪙", text: "Tippe in der Gruppe auf «Pari öffnen» → Neue Kasse. Keine Namen eintippen: Die anderen kommen über denselben Button dazu." },
      { title: "Ausgaben und Ausgleich 🧾", text: "Eine Ausgabe in zwei Tipps: Wer zahlen muss, wird markiert. Dann zeigt «Ausgleichen», wer wem was gibt, mit PayPal und Revolut bereit." },
    ],
    next: "Weiter ▶",
    back: "◀ Zurück",
    addToGroup: "➕ Pari zu einer Gruppe hinzufügen",
    help: "So funktioniert's",
  },
  fr: {
    steps: [
      { title: "Le groupe 👥", text: "Pari vit dans un groupe Telegram : coloc, voyage, foot. Crée-en un ou utilise celui que vous avez déjà." },
      { title: "Ajoute Pari 🤖", text: "Ajoute @PariCassaBot au groupe comme administrateur : il prévient tout le monde à chaque dépense et garde le chat propre." },
      { title: "Crée la cagnotte 🪙", text: "Dans le groupe touche « Ouvrir Pari » → Nouvelle cagnotte. Pas de noms à écrire : les autres entrent seuls par le même bouton." },
      { title: "Dépenses et remboursements 🧾", text: "Une dépense en deux touches : ceux qui doivent payer sont mentionnés. Puis « Régler les comptes » dit qui donne quoi à qui, avec PayPal et Revolut prêts." },
    ],
    next: "Suivant ▶",
    back: "◀ Retour",
    addToGroup: "➕ Ajouter Pari à un groupe",
    help: "Comment ça marche",
  },
};
