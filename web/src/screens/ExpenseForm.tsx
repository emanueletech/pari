import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { CATEGORIES, guessCategory } from "../../../shared/categories";
import { FX_CURRENCIES } from "../../../shared/plus";
import { parseAmount, splitAmount, type SplitMode } from "../../../shared/money";
import { api, ApiError } from "../api";
import { inputAmount, money, todayIso } from "../format";
import { useI18n, type Key } from "../i18n";
import { labelName } from "../labels";
import { useStore } from "../store";
import { closeApp, confirm, haptic, insideTelegram } from "../tg";
import { Avatar, Icon, MainAction, Section, Switch, useToast } from "../ui";

export function ExpenseForm({ id, expenseId }: { id: string; expenseId?: string }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { groups, putGroup, pop, push, setLastAdded } = useStore();
  const st = groups[id];
  const editing = expenseId ? st?.expenses.find((e) => e.id === expenseId) : undefined;
  const mine = st?.myMemberId ?? "";

  const [amountText, setAmountText] = useState(editing ? inputAmount(editing.orig?.amount ?? editing.amount, locale) : "");
  // Currency the amount is typed in (Plus: other currencies, converted at the day's rate).
  const [cur, setCur] = useState(editing?.orig?.currency ?? st.currency);
  const foreign = cur !== st.currency;
  const [rate, setRate] = useState<number | null>(editing?.orig?.rate ?? null);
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
  const typed = parseAmount(amountText);
  /** The amount in the kitty's currency, which is what gets split. */
  const amount = typed && foreign ? (rate ? Math.round(typed * rate) : null) : typed;

  useEffect(() => {
    if (!foreign) return setRate(null);
    let alive = true;
    api
      .fx(cur, st.currency, date)
      .then((r) => alive && setRate(r.rate))
      .catch(() => alive && (setRate(null), toast(t("fxError"))));
    return () => {
      alive = false;
    };
  }, [cur, date]);

  /** Plus features ask before leading to the page where Plus is bought. */
  const needPlus = async (feature: Key) => {
    if (st.plus.active) return false;
    if (await confirm(t("plusUpsell", { feature: t(feature) }))) push({ name: "plus", id });
    return true;
  };

  const pickCurrency = async (c: string) => {
    if (c !== st.currency && (await needPlus("featFx"))) return;
    haptic.select();
    setCur(c);
    if (c !== st.currency) {
      setRecurring(false);
      if (mode === "exact") setMode("equal");
    }
  };

  // Receipt photo (Plus): shrink it on the phone, let the server read it, fill the form.
  const fileRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const startScan = async () => {
    if (await needPlus("featReceipt")) return;
    fileRef.current?.click();
  };
  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    setScanning(true);
    toast(t("scanning"));
    try {
      const r = await api.receipt(id, await shrinkImage(file));
      if (r.amount) setAmountText(inputAmount(r.amount, locale));
      if (r.currency && FX_CURRENCIES.includes(r.currency as never)) setCur(r.currency);
      if (r.title && !title.trim()) setTitle(r.title);
      if (r.date) setDate(r.date);
      if (r.category && !categoryPicked) setCategory(r.category);
      haptic.success();
      toast(t("scanDone"));
    } catch (e) {
      haptic.error();
      toast(e instanceof ApiError && e.code === "receipts_today" ? t("scanLimit") : t("scanFailed"));
    } finally {
      setScanning(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  // The kitty's own labels (Plus).
  const [labelForm, setLabelForm] = useState(false);
  const [newEmoji, setNewEmoji] = useState("");
  const [newName, setNewName] = useState("");
  const openLabelForm = async () => {
    if (await needPlus("featLabels")) return;
    setLabelForm((x) => !x);
  };
  const saveLabel = async () => {
    try {
      const next = await api.addLabel(id, newEmoji.trim(), newName.trim());
      putGroup(next);
      const created = next.labels.at(-1);
      if (created) {
        setCategory(created.id);
        setCategoryPicked(true);
      }
      setNewEmoji("");
      setNewName("");
      setLabelForm(false);
      haptic.success();
    } catch {
      haptic.error();
      toast(t("labelError"));
    }
  };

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
    if (foreign && mode === "exact") return (setErr(t("fxNoExact")), haptic.error());
    const body = { title: title.trim(), amount: foreign ? typed : amount, payer, mode, parts, date, recurring: !editing && !foreign && recurring, category, currency: cur };
    try {
      if (editing) putGroup(await api.updateExpense(id, editing.id, body));
      else {
        const res = await api.addExpense(id, body);
        putGroup(res);
        // The bot has just posted the expense in the linked group: go straight back to the chat.
        if (res.chat?.notify && insideTelegram) {
          haptic.success();
          setTimeout(() => closeApp() || pop(), 250);
          return;
        }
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
        <div class="amount-input" style={{ position: "relative" }}>
          <button class="scan-btn" onClick={startScan} disabled={scanning} aria-label={t("scanReceipt")}>
            <Icon name="camera" size={16} /> {t("scanReceipt")}
            {!st.plus.active && (
              <span class="lock">
                <Icon name="star" size={12} />
              </span>
            )}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onPhoto(e.currentTarget.files?.[0])} />
          <input
            inputMode="decimal"
            placeholder={t("amountPh")}
            value={amountText}
            autoFocus={!editing}
            onInput={(e) => (setAmountText(numeric(e.currentTarget)), setErr(null))}
            aria-label={t("amountPh")}
            autoComplete="off"
            autoCorrect="off"
            spellcheck={false}
          />
          <div class="cur-wrap">
            <select class="cur-select" value={cur} aria-label={t("currency")} onChange={(e) => pickCurrency(e.currentTarget.value)}>
              {[st.currency, ...FX_CURRENCIES.filter((c) => c !== st.currency)].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <span aria-hidden="true">▾</span>
          </div>
          {foreign && typed && rate && (
            <div class="fx-note">{t("fxApprox", { amount: fmt(Math.round(typed * rate)), date: new Date(date).toLocaleDateString(locale, { day: "numeric", month: "short" }) })}</div>
          )}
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
        {st.labels.map((l) => (
          <button key={l.id} class={`cat ${category === l.id ? "on" : ""}`} role="radio" aria-checked={category === l.id} aria-label={l.name} title={l.name} onClick={() => pickCategory(l.id)}>
            {l.emoji}
          </button>
        ))}
        <button class="cat add" aria-label={t("newLabel")} title={t("newLabel")} onClick={openLabelForm}>
          ＋
        </button>
      </div>
      {labelForm && (
        <div class="label-form">
          <input class="emo" value={newEmoji} placeholder="🙂" maxLength={8} aria-label="Emoji" onInput={(e) => setNewEmoji(e.currentTarget.value)} />
          <input class="nm" value={newName} maxLength={24} placeholder={t("labelNamePh")} aria-label={t("labelNamePh")} onInput={(e) => setNewName(e.currentTarget.value)} onKeyDown={(e) => e.key === "Enter" && saveLabel()} />
          <button class="btn tint sm" onClick={saveLabel}>
            {t("addLabel")}
          </button>
        </div>
      )}
      {category && <div class="cat-name">{labelName(st, category, t)}</div>}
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
            <button
              key={m}
              class={mode === m ? "on" : ""}
              role="tab"
              aria-selected={mode === m}
              disabled={foreign && m === "exact"}
              onClick={() => (haptic.select(), setMode(m), setErr(null))}
            >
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
                onInput={(e) => {
                  const v = numeric(e.currentTarget);
                  setWeights((w) => ({ ...w, [m.id]: v }));
                }}
                autoComplete="off"
                aria-label={t("shares")}
              />
            )}
            {mode === "exact" ? (
              <input
                class="mini-input"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0,00"
                value={exacts[m.id]}
                onInput={(e) => {
                  const v = numeric(e.currentTarget);
                  setExacts((x) => ({ ...x, [m.id]: v }));
                  setErr(null);
                }}
              />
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

      {!editing && !foreign && (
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

/** Shrinks a photo to at most 1400px and JPEG, so it travels fast and fits the server limit. */
async function shrinkImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const scale = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Amount fields keep only digits, dots and commas: desktop keyboards would otherwise let letters in. */
function numeric(el: HTMLInputElement): string {
  const v = el.value.replace(/[^\d.,]/g, "");
  if (v !== el.value) {
    const pos = Math.max(0, (el.selectionStart ?? v.length) - (el.value.length - v.length));
    el.value = v;
    el.setSelectionRange(pos, pos);
  }
  return v;
}
