// Usage numbers, only for the author (the API answers 403 to everyone else). Italian only: one reader.
import { useEffect, useState } from "preact/hooks";
import type { Stats } from "../../../shared/types";
import { api } from "../api";
import type { IconName } from "../icons";
import { TINT } from "../icons";
import { Hero, Icon, Section } from "../ui";

function Row({ icon, tint, title, value, sub }: { icon: IconName; tint: keyof typeof TINT; title: string; value: number; sub?: string }) {
  return (
    <div class="row nav">
      <span class="sq" style={{ background: TINT[tint] }}>
        <Icon name={icon} size={18} />
      </span>
      <div class="grow">
        <div class="title">{title}</div>
        {sub && <div class="sub">{sub}</div>}
      </div>
      <span class="value">{value.toLocaleString("it-IT")}</span>
    </div>
  );
}

export function StatsPage() {
  const [s, setS] = useState<Stats | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api.stats().then(setS, () => setFailed(true));
  }, []);
  // Screen and Telegram insets, to check the layout on devices we cannot test.
  const css = getComputedStyle(document.documentElement);
  const sides = (k: string) => ["left", "top", "right"].map((d) => parseInt(css.getPropertyValue(`--tg-${k}-inset-${d}`)) || 0).join("/");
  const n = (v: number) => v.toLocaleString("it-IT");
  return (
    <div class="screen with-hero">
      <Hero small title="Statistiche" text="Attivi = hanno aperto Pari nel periodo." />
      {failed && <p class="note">Non riesco a caricare le statistiche.</p>}
      {!s && !failed && <p class="note">Carico…</p>}
      {s && (
        <>
          <Section>
            <Row icon="users" tint="blue" title="Utenti Telegram" value={s.users} sub={`+${n(s.newUsers7)} negli ultimi 7 giorni (anche browser)`} />
            <Row icon="link" tint="green" title="Utenti dal browser" value={s.webUsers} />
          </Section>
          <div class="section-head">Attivi</div>
          <Section>
            <Row icon="pulse" tint="green" title="Ultime 24 ore" value={s.active1} />
            <Row icon="calendar" tint="teal" title="Ultimi 7 giorni" value={s.active7} />
            <Row icon="calendar" tint="gray" title="Ultimi 30 giorni" value={s.active30} />
          </Section>
          <div class="section-head">Casse</div>
          <Section>
            <Row icon="wallet" tint="green" title="Casse" value={s.kitties} sub={`${n(s.kittiesActive30)} con spese negli ultimi 30 giorni`} />
            <Row icon="history" tint="blue" title="Spese registrate" value={s.expenses} />
          </Section>
          <div class="section-head">Stelle</div>
          <Section>
            <Row icon="starCircle" tint="gold" title="Caffè" value={s.tips} sub={`${n(s.tipStars)} Stelle`} />
            <Row icon="star" tint="orange" title="Pari Plus" value={s.plus} sub={`${n(s.plusStars)} Stelle`} />
          </Section>
        </>
      )}
      <p class="note">
        Schermo {innerWidth}×{innerHeight} @{devicePixelRatio} · margini {sides("safe-area")} · Telegram {sides("content-safe-area")}
      </p>
    </div>
  );
}
