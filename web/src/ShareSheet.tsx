// Outside Telegram: the ready-made message, with WhatsApp first, then the phone's share menu, then copy.
import { useEffect, useState } from "preact/hooks";
import { useI18n } from "./i18n";
import { whatsAppLink } from "./share";
import { copyText, haptic } from "./tg";
import { Icon, useToast } from "./ui";

export function WhatsAppButton({ text, label, onSent, small }: { text: string; label: string; onSent?: () => void; small?: boolean }) {
  return (
    <a class={`btn wa ${small ? "sm" : "block"}`} href={whatsAppLink(text)} target="_blank" rel="noopener" onClick={() => (haptic.tap(), onSent?.())}>
      <img src="/brands/whatsapp.svg" width={small ? 18 : 22} height={small ? 18 : 22} alt="" class="wa-logo" />
      {label}
    </a>
  );
}

/** The preview shows *bold* the way WhatsApp will. */
function asWhatsApp(text: string) {
  return text.split(/(\*[^*\n]+\*)/g).map((part, i) => (/^\*[^*\n]+\*$/.test(part) ? <b key={i}>{part.slice(1, -1)}</b> : part));
}

export function ShareSheet() {
  const { t } = useI18n();
  const toast = useToast();
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    const on = (e: Event) => setText((e as CustomEvent<string>).detail);
    addEventListener("pari-share", on);
    return () => removeEventListener("pari-share", on);
  }, []);

  if (!text) return null;
  const close = () => setText(null);
  return (
    <div class="sheet-backdrop" onClick={close}>
      <div class="sheet" role="dialog" aria-label={t("shareTitle")} onClick={(e) => e.stopPropagation()}>
        <div class="sheet-grab" />
        <b class="sheet-title">{t("shareTitle")}</b>
        <pre class="sheet-preview">{asWhatsApp(text)}</pre>
        <WhatsAppButton text={text} label={t("shareWhatsApp")} onSent={close} />
        <div class="btns" style={{ marginTop: "8px" }}>
          {typeof navigator.share === "function" && (
            <button class="btn soft" style={{ flex: 1 }} onClick={() => navigator.share({ text }).then(close, () => undefined)}>
              <Icon name="share" size={16} /> {t("shareOther")}
            </button>
          )}
          <button class="btn soft" style={{ flex: 1 }} onClick={async () => (await copyText(text)) && (toast(t("shareCopied")), close())}>
            <Icon name="copy" size={16} /> {t("shareCopy")}
          </button>
        </div>
      </div>
    </div>
  );
}
