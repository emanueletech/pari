import { useI18n } from "../i18n";
import { money } from "../format";
import { useStore } from "../store";
import { haptic, insideTelegram } from "../tg";
import { Icon, Logo, MainAction, Mascot, Section, Credits } from "../ui";
import { TutorialCards } from "./Tutorial";
import { InstallCard } from "../InstallCard";

export function Home() {
  const { t, locale } = useI18n();
  const { boot, push } = useStore();
  const groups = boot.groups;

  return (
    <div class="screen">
      <div class="topbar">
        <div class="grow">
          <Logo height={30} />
        </div>
        {groups.length > 0 && insideTelegram && (
          <button class="icon-btn" aria-label={t("tutorialOpen")} onClick={() => push({ name: "tutorial" })}>
            <Icon name="help" />
          </button>
        )}
        <button class="icon-btn" aria-label={t("settings")} onClick={() => push({ name: "settings" })}>
          <Icon name="gear" />
        </button>
      </div>

      {!insideTelegram && <InstallCard />}

      {groups.length === 0 ? (
        <>
          <div class="section empty" style={{ paddingBottom: "8px" }}>
            <Mascot size={72} />
            <b>{t("homeEmpty")}</b>
            <p>{t(insideTelegram ? "homeEmptyBody" : "webHomeEmptyBody")}</p>
          </div>
          {insideTelegram && <TutorialCards compact />}
        </>
      ) : (
        <Section head={t("homeTitle")}>
          {groups.map((g) => (
            <button
              key={g.id}
              class="row"
              onClick={() => {
                haptic.tap();
                push({ name: "group", id: g.id });
              }}
            >
              <div class="avatar" style={{ background: "var(--accent)" }}>
                <Icon name="wallet" />
              </div>
              <div class="grow">
                <div class="title">{g.name}</div>
                <div class="sub">{t("people", { n: g.members })}</div>
              </div>
              <div class="end">
                {g.myBalance === 0 ? (
                  <span class="muted">{t("even")}</span>
                ) : (
                  <span class={`amount ${g.myBalance > 0 ? "pos" : "neg"}`}>
                    {g.myBalance > 0 ? "+" : "−"}
                    {money(Math.abs(g.myBalance), g.currency, locale)}
                  </span>
                )}
              </div>
            </button>
          ))}
        </Section>
      )}

      {insideTelegram && <Section>
        <div class="banner">
          <div class="ico">
            <Icon name="users" />
          </div>
          <div>
            <b>{t("howTitle")}</b>
            <p style={{ margin: 0 }}>{t("howBody")}</p>
          </div>
        </div>
      </Section>}

      <Credits />

      <MainAction text={t("newKitty")} onClick={() => push({ name: "create" })} />
    </div>
  );
}
