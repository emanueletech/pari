import { useMemo, useState } from "preact/hooks";
import { CATEGORIES, guessCategory } from "../../../shared/categories";
import { parseAmount, splitAmount, type SplitMode } from "../../../shared/money";
import { api } from "../api";
import { inputAmount, money, todayIso } from "../format";
import { useI18n, type Key } from "../i18n";
import { useStore } from "../store";
import { confirm, haptic } from "../tg";
import { Avatar, MainAction, Section, Switch, useToast } from "../ui";

export function ExpenseForm({ id, expenseId }: { id: string; expenseId?: string }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { groups, putGroup, pop, setLastAdded } = useStore();
  const st = groups[id];
  const editing = expenseId ? st?.expenses.find((e) => e.id === expenseId) : undefined;
  const mine = st?.myMemberId ?? "";

  const [amountText, setAmountText] = useState(editing ? inputAmount(editing.amount, locale) : "");
  const [title, setTitle] = useState(editing?.title ?? "");
  const [payer, setPayer] = useState(editing?.payer ?? mine);
  const [mode, setMode] = useState<SplitMode>(editing?.mode ?? "equal");
  const [date, setDate] = useState(editing?.date ?? todayIso());
  const [recurring, setRecurring] = useState(false);
  // The label follows the title until the user picks one by hand.
  const [category, setCategory] = useState<string | null>(editing?.category ?? null);
  const [categoryPicked, setCategoryPicked] = useState(!!editing);
  const onTitle = (v: string) => {
    setTitle(v);
    setErr(null);
    if (!categoryPicked) setCategory(guessCategory(v));
  };
  const pickCategory = (c: string) => {
    haptic.select();
    setCategoryPicked(true);
    setCategory((cur) => (cur === c ? null : c));
  };
  // Per-member inclusion and values (shares weight or exact text)
  const [included, setIncluded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(st.members.map((m) => [m.id, editing ? editing.shares.some((s) => s.member === m.id) : true])),
  );
  const [weights, setWeights] = useState<Record<string, string>>(() =>
    Object.fromEntries(st.members.map((m) => [m.id, String(editing?.mode === "shares" ? (editing.shares.find((s) => s.member === m.id)?.value ?? 1) : 1)])),
  );
  const [exacts, setExacts] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      st.members.map((m) => {
        const s = editing?.mode === "exact" ? editing.shares.find((x) => x.member === m.id) : undefined;
        return [m.id, s ? inputAmount(s.amount, locale) : ""];
      }),
    ),
  );
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fmt = (c: number) => money(c, st.currency, locale);
  const amount = parseAmount(amountText);

  const parts = useMemo(() => {
    if (mode === "exact") return st.members.map((m) => ({ member: m.id, value: parseAmount(exacts[m.id] || "") ?? 0 })).filter((p) => p.value > 0);
    if (mode === "shares") return st.members.filter((m) => included[m.id]).map((m) => ({ member: m.id, value: Number(String(weights[m.id]).replace(",", ".")) || 0 })).filter((p) => p.value > 0);
    return st.members.filter((m) => included[m.id]).map((m) => ({ member: m.id, value: 1 }));
  }, [mode, included, weights, exacts, st.members]);

  const preview = useMemo(() => {
    if (!amount || parts.length === 0 || mode === "exact") return null;
    try {
      return new Map(splitAmount(amount, mode, parts).map((s) => [s.member, s.amount]));
    } catch {
      return null;
    }
  }, [amount, parts, mode]);

  const exactSum = parts.reduce((s, p) => s + (mode === "exact" ? p.value : 0), 0);
  const exactDiff = amount && mode === "exact" ? amount - exactSum : 0;

  const submit = async () => {
    if (!amount) return (setErr(t("errAmount")), haptic.error());
    if (!title.trim()) return (setErr(t("errTitle")), haptic.error());
    if (parts.length === 0) return (setErr(t("errParts")), haptic.error());
    if (mode === "exact" && exactDiff !== 0) return (setErr(t("errExact")), haptic.error());
    setBusy(true);
    const body = { title: title.trim(), amount, payer, mode, parts, date, recurring: !editing && recurring, category };
    try {
      if (editing) putGroup(await api.updateExpense(id, editing.id, body));
      else {
        const res = await api.addExpense(id, body);
        putGroup(res);
        setLastAdded({ group: id, expense: res.createdExpense });
      }
      haptic.success();
      pop();
    } catch {
      haptic.error();
      toast(t("error"));
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!editing || !(await confirm(t("deleteConfirm")))) return;
    putGroup(await api.deleteExpense(id, editing.id));
    haptic.success();
    pop();
  };

  const day = Number(date.slice(8, 10));
  const toggle = (mid: string) => {
    haptic.select();
    setIncluded((x) => ({ ...x, [mid]: !x[mid] }));
  };

  return (
    <div class="screen">
      <div class="cols">
      <div class="col-a">
      <div class="section">
        <div class="amount-input">
          <input
            inputMode="decimal"
            placeholder={t("amountPh")}
            value={amountText}
            autoFocus={!editing}
            onInput={(e) => (setAmountText(e.currentTarget.value), setErr(null))}
            aria-label={t("amountPh")}
          />
          <div class="cur">{st.currency}</div>
        </div>
        <div class="title-input">
          <input value={title} maxLength={80} placeholder={t("whatForPh")} aria-label={t("whatFor")} onInput={(e) => onTitle(e.currentTarget.value)} />
        </div>
      <div class="cat-row" role="radiogroup" aria-label={t("categoryLabel")}>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            class={`cat ${category === c.id ? "on" : ""}`}
            role="radio"
            aria-checked={category === c.id}
            aria-label={t(`cat_${c.id}` as Key)}
            title={t(`cat_${c.id}` as Key)}
            onClick={() => pickCategory(c.id)}
          >
            {c.emoji}
          </button>
        ))}
      </div>
      {category && <div class="cat-name">{t(`cat_${category}` as Key)}</div>}
      </div>
      {err && <div class="err">{err}</div>}

      <Section>
        <div class="field">
          <label>{t("paidByLabel")}</label>
          <select value={payer} onChange={(e) => setPayer(e.currentTarget.value)}>
            {st.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.isMe ? `${m.name} (${t("you")})` : m.name}
              </option>
            ))}
          </select>
        </div>
        <div class="field">
          <label>{t("date")}</label>
          <input type="date" value={date} max="2100-12-31" onInput={(e) => setDate(e.currentTarget.value || todayIso())} />
        </div>
      </Section>

      </div>
      <div class="col-b">
      <div class="section-head first">{t("split")}</div>
      <div class="section">
        <div class="seg" role="tablist">
          {(["equal", "shares", "exact"] as SplitMode[]).map((m) => (
            <button key={m} class={mode === m ? "on" : ""} role="tab" aria-selected={mode === m} onClick={() => (haptic.select(), setMode(m), setErr(null))}>
              {t(m)}
            </button>
          ))}
        </div>
        {st.members.map((m) => (
          <div class="row" key={m.id} onClick={mode !== "exact" ? () => toggle(m.id) : undefined} style={{ cursor: mode !== "exact" ? "pointer" : "default" }}>
            {mode !== "exact" && <div class={`check ${included[m.id] ? "on" : ""}`} />}
            <Avatar member={m} size="sm" />
            <div class="grow">
              <div class="title">{m.isMe ? `${m.name} (${t("you")})` : m.name}</div>
            </div>
            {mode === "shares" && included[m.id] && (
              <input
                class="mini-input"
                inputMode="decimal"
                value={weights[m.id]}
                style={{ width: "56px" }}
                onClick={(e) => e.stopPropagation()}
                onInput={(e) => setWeights((w) => ({ ...w, [m.id]: e.currentTarget.value }))}
                aria-label={t("shares")}
              />
            )}
            {mode === "exact" ? (
              <input class="mini-input" inputMode="decimal" placeholder="0,00" value={exacts[m.id]} onInput={(e) => (setExacts((x) => ({ ...x, [m.id]: e.currentTarget.value })), setErr(null))} />
            ) : (
              <span class="amount muted" style={{ minWidth: "72px", textAlign: "right" }}>
                {preview?.get(m.id) !== undefined ? fmt(preview.get(m.id)!) : ""}
              </span>
            )}
          </div>
        ))}
        {mode === "equal" && preview && parts.length > 0 && (
          <div class="pad muted" style={{ fontSize: "14px", borderTop: "0.5px solid var(--sep)" }}>
            {t("each", { amount: fmt(Math.floor(amount! / parts.length)) })}
          </div>
        )}
        {mode === "exact" && amount && exactDiff !== 0 && (
          <div class="pad" style={{ fontSize: "14px", borderTop: "0.5px solid var(--sep)", color: exactDiff < 0 ? "var(--danger)" : "var(--sub)" }}>
            {exactDiff > 0 ? t("left", { amount: fmt(exactDiff) }) : t("over", { amount: fmt(-exactDiff) })}
          </div>
        )}
      </div>

      {!editing && (
        <Section>
          <div class="row plain">
            <div class="grow">
              <div class="title">{t("repeat")}</div>
              <div class="sub">{t("repeatHint", { day })}</div>
            </div>
            <Switch on={recurring} onChange={setRecurring} label={t("repeat")} />
          </div>
        </Section>
      )}

      {editing && (
        <button class="btn danger block" onClick={remove}>
          {t("deleteExpense")}
        </button>
      )}

      </div>
      </div>

      <MainAction text={editing ? t("saveButton") : t("addButton")} onClick={submit} loading={busy} />
    </div>
  );
}
