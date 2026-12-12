import type { ComponentChildren } from "preact";
import { createContext } from "preact";
import { useContext, useEffect, useRef, useState } from "preact/hooks";
import { CREDITS } from "../../shared/credits";
import type { Member } from "../../shared/types";
import { useI18n } from "./i18n";
import { hueFor, initials } from "./format";
import { hasNativeMainButton, haptic, openLink, tg } from "./tg";

// ---------- icons (inline, stroke-based) ----------
const paths: Record<string, string> = {
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1c.6.5 1.3.9 2 1.2l.4 2.6h4l.4-2.6c.7-.3 1.4-.7 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z",
  history: "M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2",
  share: "M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13",
  plus: "M12 5v14M5 12h14",
  arrow: "M5 12h14M13 6l6 6-6 6",
  repeat: "M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3",
  bell: "M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0",
  bank: "M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2 10l10-6 10 6",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  check: "M5 12l5 5 9-10",
  sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z",
  wallet: "M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2Zm14 7h.01",
  link: "M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  trash: "M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14",
  help: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01",
};
export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={name === "gear" ? 1.6 : 2} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

// ---------- mascot ----------
export function Mascot({ size = 92 }: { size?: number }) {
  return (
    <svg class="mascot" width={size} height={size} viewBox="90 90 460 470" aria-hidden="true">
      <circle cx="320" cy="338" r="214" fill="#D08A12" />
      <circle cx="320" cy="320" r="214" fill="#F7B733" />
      <circle cx="320" cy="320" r="182" fill="#FFCB4F" />
      <circle cx="320" cy="320" r="182" fill="none" stroke="#E69B12" stroke-width="10" stroke-dasharray="2 22" stroke-linecap="round" />
      <path d="M190 250 A150 150 0 0 1 300 170" fill="none" stroke="#FFE7A3" stroke-width="18" stroke-linecap="round" />
      <ellipse cx="214" cy="346" rx="28" ry="17" fill="#F28C6B" opacity="0.7" />
      <ellipse cx="426" cy="346" rx="28" ry="17" fill="#F28C6B" opacity="0.7" />
      <ellipse cx="262" cy="286" rx="20" ry="27" fill="#3A2A12" />
      <ellipse cx="378" cy="286" rx="20" ry="27" fill="#3A2A12" />
      <circle cx="269" cy="275" r="7" fill="#fff" />
      <circle cx="385" cy="275" r="7" fill="#fff" />
      <path d="M266 346 Q320 346 374 346 Q368 408 320 408 Q272 408 266 346 Z" fill="#3A2A12" />
      <path d="M292 392 Q320 376 348 392 Q340 406 320 406 Q300 406 292 392 Z" fill="#F0705A" />
    </svg>
  );
}

// ---------- credits (required by NOTICE, AGPL 7(b)) ----------
/** Official monochrome glyphs (unmodified), black in light mode and white in dark mode. */
function BrandIcon({ name }: { name: "instagram" | "github" }) {
  return (
    <>
      <img class="brand-light" src={`/brands/${name}.svg`} width={14} height={14} alt="" />
      <img class="brand-dark" src={`/brands/${name}-white.svg`} width={14} height={14} alt="" />
    </>
  );
}

export function Credits() {
  const { t } = useI18n();
  return (
    <div class="credits">
      <div>{t("creditsBy", { author: CREDITS.author })}</div>
      <div class="credits-links">
        <button class="link social" onClick={() => openLink(CREDITS.instagram)}>
          <BrandIcon name="instagram" /> Instagram
        </button>
        <button class="link social" onClick={() => openLink(CREDITS.github)}>
          <BrandIcon name="github" /> GitHub
        </button>
        <button class="link" onClick={() => openLink(CREDITS.source)}>
          {t("creditsSource")}
        </button>
      </div>
    </div>
  );
}

// ---------- avatars ----------
export function Avatar({ member, size }: { member: Pick<Member, "id" | "name" | "photo" | "userId"> & { supporter?: boolean }; size?: "sm" }) {
  const [broken, setBroken] = useState(false);
  const ghost = !member.userId;
  return (
    <div
      class={`avatar ${size ?? ""} ${ghost ? "ghost" : ""} ${member.supporter ? "supporter" : ""}`}
      style={ghost ? undefined : { background: `hsl(${hueFor(member.id)} 55% 48%)` }}
    >
      {member.photo && !broken ? <img src={member.photo} alt="" onError={() => setBroken(true)} /> : initials(member.name)}
    </div>
  );
}

export function Section({ head, foot, children }: { head?: string; foot?: string; children: ComponentChildren }) {
  return (
    <>
      {head && <div class="section-head">{head}</div>}
      <div class="section">{children}</div>
      {foot && <div class="section-foot">{foot}</div>}
    </>
  );
}

// ---------- toast ----------
const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ComponentChildren }) {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<number>();
  const show = (m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2600) as unknown as number;
  };
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && <div class="toast" role="status">{msg}</div>}
    </ToastCtx.Provider>
  );
}

// ---------- main action: Telegram's native bottom button, or our own outside Telegram ----------
export function MainAction({ text, onClick, disabled, loading }: { text: string; onClick: () => void; disabled?: boolean; loading?: boolean }) {
  const cb = useRef(onClick);
  cb.current = onClick;
  useEffect(() => {
    if (!hasNativeMainButton) return;
    const mb = tg!.MainButton;
    const handler = () => {
      haptic.tap();
      cb.current();
    };
    mb.onClick(handler);
    return () => {
      mb.offClick(handler);
      mb.hideProgress();
      mb.hide();
    };
  }, []);
  useEffect(() => {
    if (!hasNativeMainButton) return;
    const mb = tg!.MainButton;
    mb.setParams({ text, color: "#1FA37A", text_color: "#FFFFFF", is_active: !disabled, is_visible: true, has_shine_effect: false });
    if (loading) mb.showProgress(false);
    else mb.hideProgress();
  }, [text, disabled, loading]);
  if (hasNativeMainButton) return null;
  return (
    <div class="fab-wrap">
      <button class="btn primary" disabled={disabled || loading} onClick={() => cb.current()}>
        {loading ? "…" : text}
      </button>
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button class={`switch ${on ? "on" : ""}`} role="switch" aria-checked={on} aria-label={label} onClick={() => (haptic.select(), onChange(!on))} />;
}

// ---------- logo: letters follow the theme colour, the "=" stays brand green ----------
import logoSvg from "./assets/logo.svg?raw";
export function Logo({ height = 30 }: { height?: number }) {
  return <span class="logo" style={{ height: `${height}px`, display: "inline-flex" }} role="img" aria-label="Pari" dangerouslySetInnerHTML={{ __html: logoSvg.replace(/width="\d+" height="\d+"/, `height="${height}"`) }} />;
}
