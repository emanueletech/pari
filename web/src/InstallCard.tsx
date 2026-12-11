// Outside Telegram: a one-time card that puts Pari on the home screen like an app.
import { useEffect, useState } from "preact/hooks";
import { useI18n } from "./i18n";
import { copyText, haptic } from "./tg";
import { Icon, useToast } from "./ui";
import { canPromptInstall, isIos, isStandalone, onInstallable, personalLink, promptInstall, webToken } from "./web";

const KEY = "pari.installDismissed";

function dismissed(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function InstallCard() {
  const { t } = useI18n();
  const toast = useToast();
  const [hidden, setHidden] = useState(() => isStandalone() || dismissed());
  const [, rerender] = useState(0);
  useEffect(() => onInstallable(() => rerender((n) => n + 1)), []);

  const ios = isIos();
  if (hidden || (!ios && !canPromptInstall())) return null;
  const close = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* fine */
    }
    setHidden(true);
  };

  return (
    <div class="section">
      <div class="banner">
        <div class="ico">
          <img src="/icon-192.png" width={28} height={28} alt="" style={{ borderRadius: "7px" }} />
        </div>
        <div style={{ flex: 1 }}>
          <b>{t("installTitle")}</b>
          <p>{ios ? t("installIos") : t("installBody")}</p>
          <div class="btns" style={{ marginTop: "8px" }}>
            {ios ? (
              <button
                class="btn tint sm"
                onClick={async () => {
                  const token = webToken();
                  if (token && (await copyText(personalLink(token)))) {
                    haptic.success();
                    toast(t("installCopied"));
                  }
                }}
              >
                <Icon name="copy" size={16} /> {t("installCopy")}
              </button>
            ) : (
              <button class="btn tint sm" onClick={async () => (await promptInstall()) && close()}>
                {t("installButton")}
              </button>
            )}
            <button class="btn soft sm" onClick={close}>
              {t("later")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
