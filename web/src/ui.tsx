import type { ComponentChildren } from "preact";
import { createContext } from "preact";
import { useContext, useEffect, useRef, useState } from "preact/hooks";
import { CREDITS } from "../../shared/credits";
import type { Member } from "../../shared/types";
import { useI18n } from "./i18n";
import { hueFor, initials } from "./format";
import { hasNativeMainButton, haptic, openLink, tg } from "./tg";
import { goldStar, ICONS, TINT, type IconName } from "./icons";
import { mountMascot, sparkles } from "./mascot";

// ---------- icons (inline, stroke-based; the set lives in icons.ts) ----------
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width={name === "gear" ? 1.6 : 2}
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  );
}

/** Hero at the top of a screen, like Telegram's own apps: sparkles and the coin that turns in 3D. */
export function Hero({ title, text, small }: { title?: ComponentChildren; text?: string; small?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const coin = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const stopSparkles = sparkles(canvas.current!);
    const stopCoin = mountMascot(coin.current!);
    return () => (stopSparkles(), stopCoin());
  }, []);
  return (
    <section class={`top-hero${small ? " small" : ""}`}>
      <canvas class="sparkles" ref={canvas} />
      <div ref={coin} />
      {title && <h1>{title}</h1>}
      {text && <p>{text}</p>}
    </section>
  );
}

/** Makes the coin in the hero hop and spin (after a payment). */
export const celebrate = () => document.querySelector(".mascot3d")?.dispatchEvent(new Event("celebrate"));

/** A row with a coloured icon square, like Telegram's settings. */
export function NavRow({ icon, tint, title, sub, value, onClick }: { icon: IconName; tint: keyof typeof TINT; title: string; sub?: string; value?: ComponentChildren; onClick: () => void }) {
  return (
    <button class="row nav" onClick={() => (haptic.select(), onClick())}>
      <span class="sq" style={{ background: TINT[tint] }}>
        <Icon name={icon} size={18} />
      </span>
      <div class="grow">
        <div class="title">{title}</div>
        {sub && <div class="sub wrap">{sub}</div>}
      </div>
      {value != null && <span class="value">{value}</span>}
      <span class="chev">›</span>
    </button>
  );
}

/** A half-width card with an icon square (two side by side). */
export function Tile({ icon, tint, title, onClick }: { icon: IconName; tint: keyof typeof TINT; title: string; onClick: () => void }) {
  return (
    <button class="tile" onClick={() => (haptic.select(), onClick())}>
      <span class="sq" style={{ background: TINT[tint] }}>
        <Icon name={icon} size={18} />
      </span>
      <span class="title">{title}</span>
    </button>
  );
}

/** Two cards side by side (Telegram's own Stars picker): a gold star fan, the amount and its name. */
export function StarCard({ stars, copies, name, badge, onClick }: { stars: number; copies: number; name: string; badge?: string; onClick: () => void }) {
  const { t } = useI18n();
  return (
    <button class={`star-card${badge ? " popular" : ""}`} onClick={() => (haptic.tap(), onClick())}>
      {badge && <span class="star-badge">{badge}</span>}
      <span class="star-row" dangerouslySetInnerHTML={{ __html: goldStar(copies) }} />
      <span class="star-amount">
        {stars}
        <small> {t("starsWord")}</small>
      </span>
      <span class="star-sub">{name}</span>
    </button>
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
