import { CREDITS } from "../../../shared/credits";
import { useI18n } from "../i18n";
import { money } from "../format";
import { useStore } from "../store";
import { haptic, insideTelegram, openLink } from "../tg";
import { TINT } from "../icons";
import { Credits, Hero, Icon, Logo, MainAction, NavRow, Section, Tile } from "../ui";
import { TutorialCards } from "./Tutorial";
import { InstallCard } from "../InstallCard";

export function Home() {
  const { t, locale } = useI18n();
  const { boot, push } = useStore();
  const groups = boot.groups;

  return (
    <div class="screen with-hero">
      <Hero title={<Logo height={38} />} text={t("heroTagline")} />

      {!insideTelegram && <InstallCard />}

      {groups.length === 0 ? (
        <>
          <Section>
            <div class="empty">
              <b>{t("homeEmpty")}</b>
              <p>{t(insideTelegram ? "homeEmptyBody" : "webHomeEmptyBody")}</p>
            </div>
          </Section>
          {insideTelegram && <TutorialCards compact />}
        </>
      ) : (
        <>
          <div class="section-head">{t("homeTitle")}</div>
          <Section>
            {groups.map((g) => (
              <button
                key={g.id}
                class="row nav"
                onClick={() => {
                  haptic.tap();
                  push({ name: "group", id: g.id });
                }}
              >
                <span class="sq" style={{ background: TINT.green }}>
                  <Icon name="wallet" size={18} />
                </span>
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
                <span class="chev">›</span>
              </button>
            ))}
          </Section>
          {insideTelegram && <div class="section-foot">{t("howBody")}</div>}
        </>
      )}

      <Section>
        <NavRow icon="gear" tint="gray" title={t("settings")} sub={t("settingsSub")} onClick={() => push({ name: "settings" })} />
      </Section>

      {insideTelegram && (
        <div class="tiles">
          <Tile icon="starCircle" tint="gold" title={t("tipNav")} onClick={() => push({ name: "tip" })} />
          <Tile icon="info" tint="teal" title={t("tutorialOpen")} onClick={() => push({ name: "tutorial" })} />
        </div>
      )}

      {/* The GitHub app ignores ?template= and always shows the list of forms, so open that list. */}
      <Section>
        <NavRow icon="bug" tint="red" title={t("feedback")} sub={t("feedbackSub")} onClick={() => openLink(`${CREDITS.source}/issues/new/choose`)} />
      </Section>

      {boot.admin && (
        <Section>
          <NavRow icon="chart" tint="violet" title="Statistiche" sub="Solo per te" onClick={() => push({ name: "stats" })} />
        </Section>
      )}

      <Credits />

      <MainAction text={t("newKitty")} onClick={() => push({ name: "create" })} />
    </div>
  );
}
