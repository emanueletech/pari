// Emoji labels for expenses, and a guess from the title in the six languages Pari speaks.

export const CATEGORIES = [
  { id: "grocery", emoji: "🛒" },
  { id: "food", emoji: "🍽️" },
  { id: "home", emoji: "🏠" },
  { id: "bills", emoji: "💡" },
  { id: "car", emoji: "🚗" },
  { id: "transport", emoji: "🚆" },
  { id: "lodging", emoji: "🏨" },
  { id: "fun", emoji: "🎉" },
  { id: "gifts", emoji: "🎁" },
  { id: "health", emoji: "💊" },
  { id: "kids", emoji: "👶" },
  { id: "pets", emoji: "🐶" },
  { id: "other", emoji: "📦" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

const BY_ID = new Map<string, string>(CATEGORIES.map((c) => [c.id, c.emoji]));

export function isCategory(id: unknown): id is CategoryId {
  return typeof id === "string" && BY_ID.has(id);
}

export function categoryEmoji(id: string | null | undefined): string | null {
  return id ? (BY_ID.get(id) ?? null) : null;
}

// Lower case, without accents. Short words must match whole ("gas" is not "gasolio"), longer ones
// match word starts ("pizza" also finds "pizzeria"). Order matters: the first match wins.
const KEYWORDS: [CategoryId, string[]][] = [
  ["bills", ["bolletta", "luce", "gas", "enel", "acea", "hera", "a2a", "iren", "acqua", "internet", "fibra", "wifi", "tim", "vodafone", "fastweb", "iliad", "telefono", "condominio", "tari", "bill", "electric", "water", "phone", "factura", "conta", "rechnung", "strom", "facture", "electricite"]],
  ["grocery", ["spesa", "supermercato", "conad", "coop", "esselunga", "lidl", "eurospin", "carrefour", "pam", "despar", "aldi", "penny", "md", "tigre", "mercato", "frutta", "verdura", "pane", "latte", "grocer", "supermarket", "tesco", "compra", "mercadona", "mercado", "supermercado", "einkauf", "rewe", "edeka", "courses", "leclerc", "auchan", "intermarche"]],
  ["food", ["pizza", "cena", "pranzo", "colazione", "ristorante", "trattoria", "osteria", "sushi", "kebab", "burger", "hamburger", "mcdonald", "bar", "caffe", "aperitivo", "apericena", "gelato", "birra", "vino", "glovo", "deliveroo", "justeat", "dinner", "lunch", "breakfast", "restaurant", "coffee", "drinks", "beer", "cene", "comida", "almoco", "jantar", "pizzeria", "abendessen", "mittagessen", "essen", "diner", "dejeuner", "resto"]],
  ["car", ["benzina", "gasolio", "diesel", "carburante", "pieno", "ricarica", "supercharger", "tesla", "autostrada", "pedaggio", "telepass", "parcheggio", "bollo", "assicurazione", "meccanico", "tagliando", "gomme", "lavaggio", "fuel", "petrol", "parking", "toll", "gasolina", "aparcamiento", "combustivel", "tanken", "parken", "essence", "peage"]],
  ["transport", ["treno", "trenitalia", "italo", "frecciarossa", "aereo", "volo", "ryanair", "easyjet", "ita", "taxi", "uber", "freenow", "bus", "metro", "atac", "biglietto", "traghetto", "nave", "noleggio", "train", "flight", "ticket", "tren", "vuelo", "billete", "comboio", "voo", "zug", "flug", "bahn", "avion", "billet"]],
  ["lodging", ["hotel", "albergo", "airbnb", "booking", "b&b", "bnb", "ostello", "villa", "campeggio", "camping", "hostel", "alojamiento", "pousada", "unterkunft", "hebergement", "gite"]],
  ["home", ["affitto", "casa", "mutuo", "pulizie", "ikea", "leroy", "mobili", "detersivi", "rent", "house", "furniture", "cleaning", "alquiler", "aluguel", "miete", "wohnung", "loyer", "maison", "menage"]],
  ["health", ["farmacia", "medico", "dottore", "dentista", "visita", "ticket sanitario", "ospedale", "analisi", "pharmacy", "doctor", "dentist", "medicine", "farmacia", "apotheke", "arzt", "pharmacie", "medecin"]],
  ["kids", ["scuola", "asilo", "nido", "pannolini", "bambini", "babysitter", "giocattoli", "mensa", "school", "nappies", "diapers", "kids", "toys", "escuela", "colegio", "panales", "escola", "fraldas", "kita", "schule", "windeln", "ecole", "creche", "couches"]],
  ["pets", ["veterinario", "vet", "cane", "gatto", "crocchette", "lettiera", "dog", "cat", "pet", "perro", "gato", "cachorro", "hund", "katze", "tierarzt", "chien", "chat", "veterinaire"]],
  ["gifts", ["regalo", "compleanno", "festa di", "gift", "present", "birthday", "presente", "geschenk", "geburtstag", "cadeau", "anniversaire"]],
  ["fun", ["cinema", "concerto", "teatro", "museo", "biglietti", "netflix", "spotify", "disney", "dazn", "sky", "palestra", "calcetto", "padel", "partita", "discoteca", "festa", "gioco", "movie", "concert", "theatre", "gym", "game", "party", "cine", "fiesta", "kino", "konzert", "fete", "jeu"]],
];

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

/** Best guess for a title, or null when nothing obvious matches. */
export function guessCategory(title: string): CategoryId | null {
  const text = ` ${normalize(title).replace(/[^a-z0-9&]+/g, " ")} `;
  for (const [id, words] of KEYWORDS) {
    for (const w of words) if (text.includes(w.length <= 4 ? ` ${w} ` : ` ${w}`)) return id;
  }
  return null;
}
