// Line icons (24×24, drawn with currentColor) used instead of emoji, which render differently on
// every platform and are never centred in the icon squares. Same set as Carica Qui.
const d = (path: string) => `<path d="${path}"/>`;

export const ICONS = {
  gear: d("M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1c.6.5 1.3.9 2 1.2l.4 2.6h4l.4-2.6c.7-.3 1.4-.7 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z"),
  history: d("M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2"),
  share: d("M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13"),
  plus: d("M12 5v14M5 12h14"),
  arrow: d("M5 12h14M13 6l6 6-6 6"),
  repeat: d("M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"),
  bell: d("M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"),
  bank: d("M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2 10l10-6 10 6"),
  copy: d("M9 9h11v11H9zM5 15H4V4h11v1"),
  check: d("M5 12l5 5 9-10"),
  sparkle: d("M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"),
  wallet: d("M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2Zm14 7h.01"),
  link: d("M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"),
  users: d("M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"),
  trash: d("M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"),
  help: d("M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"),
  // From Carica Qui
  coffee: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 3.5c0 1.2 1 1.3 1 2.5M12 3.5c0 1.2 1 1.3 1 2.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.01"/>',
  chart: '<path d="M5 20v-9M12 20V5M19 20v-6"/>',
  pulse: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  bug: '<path d="M8 10h8v4a4 4 0 0 1-8 0z"/><path d="M9.5 10V8.5a2.5 2.5 0 0 1 5 0V10M4 13.5h4M16 13.5h4M5 8.5l3 2M19 8.5l-3 2M5 19l3-2M19 19l-3-2"/>',
  star: '<path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z" fill="currentColor"/>',
  starCircle: '<g transform="translate(12 12) scale(1.3) translate(-12 -12)"><circle cx="12" cy="12" r="8.5" fill="#fff" stroke="none"/><path d="m12 7.4 1.5 3 3.2.5-2.3 2.2.5 3.2-2.9-1.5-2.9 1.5.5-3.2-2.3-2.2 3.2-.5z" fill="#f5a623" stroke="#f5a623" stroke-width="1.3"/></g>',
  // Pari Plus perks
  camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.5" r="3.5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  tag: '<path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8-9 9z"/><circle cx="8.5" cy="8.5" r="1.5"/>',
  card: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h3"/>',
  lang: '<path d="M4 5h9M8.5 3v2M6 5c.5 3 2.5 6 6 7.5M11 5c-.5 3-2.5 6-6 7.5M13 21l4-9 4 9M14.3 18h5.4"/>',
  lock: '<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
};

export type IconName = keyof typeof ICONS;

/** Coloured backgrounds of the icon squares (same as Carica Qui). */
export const TINT = {
  blue: "linear-gradient(135deg,#4facfe,#1e6fe0)",
  green: "linear-gradient(135deg,#3ee0a1,#0f8f68)",
  orange: "linear-gradient(135deg,#ffb347,#f2711c)",
  gold: "linear-gradient(135deg,#fcd15b,#f39c33)",
  red: "linear-gradient(135deg,#ff7a7a,#dc2626)",
  violet: "linear-gradient(135deg,#a78bfa,#6d28d9)",
  gray: "linear-gradient(135deg,#a0aab4,#5d6874)",
  teal: "linear-gradient(135deg,#5eead4,#0d9488)",
};

const STAR = "m11 3.5 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8z";

/**
 * A rounded gold star; bigger amounts get `copies` more stars fanned out behind it, each one
 * cut off from the next by a thin line in the card colour, like Telegram's Stars picker.
 */
export function goldStar(copies = 0, cls = "gold-star"): string {
  const step = 3.6;
  const layer = (dx: number, front: boolean) =>
    `<g transform="translate(${dx} 0) rotate(-12 11 12)"><path d="${STAR}" style="stroke:var(--card)" stroke-width="5.4" stroke-linejoin="round"/>` +
    `<path d="${STAR}" fill="url(#gold)" stroke="url(#gold)" stroke-width="2.8" stroke-linejoin="round"${front ? "" : ' opacity=".9"'}/></g>`;
  const back = Array.from({ length: copies }, (_, k) => layer((copies - k) * step, false)).join("");
  return `<svg class="${cls}" viewBox="-1 0 ${25 + copies * step} 24" aria-hidden="true"><defs><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#f5a623"/></linearGradient></defs>${back}${layer(0, true)}</svg>`;
}
