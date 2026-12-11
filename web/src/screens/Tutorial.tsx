// The visual tutorial: four cards to swipe through. Used as a screen (the "?" button)
// and inline on the empty home.
import { useRef, useState } from "preact/hooks";
import { TUTORIAL, TUTORIAL_STEPS } from "../../../shared/tutorial";
import { useI18n } from "../i18n";
import { addAnyGroupLink, useStore } from "../store";
import { haptic, openTelegramLink } from "../tg";
import { MainAction } from "../ui";

export function TutorialCards({ compact }: { compact?: boolean }) {
  const { lang } = useI18n();
  const tt = TUTORIAL[lang];
  const [step, setStep] = useState(0);
  const strip = useRef<HTMLDivElement>(null);

  const go = (i: number) => {
    const n = Math.max(0, Math.min(TUTORIAL_STEPS - 1, i));
    haptic.select();
    strip.current?.scrollTo({ left: n * strip.current.clientWidth, behavior: "smooth" });
    setStep(n);
  };
  const onScroll = () => {
    const el = strip.current;
    if (el) setStep(Math.round(el.scrollLeft / el.clientWidth));
  };

  return (
    <div class={`tutorial ${compact ? "compact" : ""}`}>
      <div class="tut-strip" ref={strip} onScroll={onScroll}>
        {tt.steps.map((s, i) => (
          <figure class="tut-card" key={i}>
            <img src={`/tutorial/${lang}/step${i + 1}.jpg`} alt={`${i + 1}/${TUTORIAL_STEPS} · ${s.title}. ${s.text}`} loading={i ? "lazy" : "eager"} />
            <figcaption>
              <b>
                {i + 1}/{TUTORIAL_STEPS} · {s.title}
              </b>
              <span>{s.text}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <div class="tut-nav">
        <button class="btn soft sm" disabled={step === 0} onClick={() => go(step - 1)}>
          {tt.back}
        </button>
        <div class="tut-dots" role="tablist">
          {tt.steps.map((s, i) => (
            <button key={i} class={i === step ? "on" : ""} role="tab" aria-selected={i === step} aria-label={s.title} onClick={() => go(i)} />
          ))}
        </div>
        <button class="btn soft sm" disabled={step === TUTORIAL_STEPS - 1} onClick={() => go(step + 1)}>
          {tt.next}
        </button>
      </div>
      <button class="btn tint block" style={{ marginTop: "12px" }} onClick={() => (haptic.tap(), openTelegramLink(addAnyGroupLink()))}>
        {tt.addToGroup}
      </button>
    </div>
  );
}

export function Tutorial() {
  const { lang, t } = useI18n();
  const { pop } = useStore();
  return (
    <div class="screen">
      <h1>{TUTORIAL[lang].help}</h1>
      <TutorialCards />
      <MainAction text={t("done")} onClick={pop} />
    </div>
  );
}
