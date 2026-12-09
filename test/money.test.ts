import { describe, expect, it } from "vitest";
import { computeBalances, naiveTransferCount, parseAmount, settle, splitAmount } from "../shared/money";

const sum = (xs: { amount: number }[]) => xs.reduce((s, x) => s + x.amount, 0);

describe("splitAmount", () => {
  it("splits equally and keeps every cent", () => {
    const s = splitAmount(1000, "equal", [{ member: "a", value: 1 }, { member: "b", value: 1 }, { member: "c", value: 1 }]);
    expect(s.map((x) => x.amount)).toEqual([334, 333, 333]);
    expect(sum(s)).toBe(1000);
  });
  it("splits by shares", () => {
    const s = splitAmount(8460, "shares", [{ member: "a", value: 2 }, { member: "b", value: 1 }]);
    expect(s).toEqual([{ member: "a", amount: 5640 }, { member: "b", amount: 2820 }]);
  });
  it("never loses a cent on awkward weights", () => {
    for (let total = 1; total < 500; total += 7) {
      const s = splitAmount(total, "shares", [{ member: "a", value: 1.5 }, { member: "b", value: 2.25 }, { member: "c", value: 0.1 }]);
      expect(sum(s)).toBe(total);
    }
  });
  it("checks exact amounts add up", () => {
    expect(() => splitAmount(1000, "exact", [{ member: "a", value: 500 }, { member: "b", value: 400 }])).toThrow("exact_sum");
    expect(splitAmount(1000, "exact", [{ member: "a", value: 1000 }, { member: "b", value: 0 }])).toEqual([{ member: "a", amount: 1000 }]);
  });
  it("rejects bad input", () => {
    expect(() => splitAmount(0, "equal", [{ member: "a", value: 1 }])).toThrow();
    expect(() => splitAmount(100, "equal", [])).toThrow();
    expect(() => splitAmount(100, "shares", [{ member: "a", value: 0 }])).toThrow();
    expect(() => splitAmount(100, "equal", [{ member: "a", value: 1 }, { member: "a", value: 1 }])).toThrow("duplicate");
  });
});

describe("settle", () => {
  it("needs fewer transfers than paying back each expense", () => {
    const shares = (payer: string, amount: number) => ({
      payer,
      shares: splitAmount(amount, "equal", ["a", "b", "c", "d"].map((m) => ({ member: m, value: 1 }))),
    });
    const expenses = [shares("a", 4000), shares("b", 2000), shares("c", 1200), shares("d", 800)];
    const bal = computeBalances(["a", "b", "c", "d"], expenses, []);
    const plan = settle(bal);
    expect(plan.length).toBeLessThanOrEqual(3);
    expect(naiveTransferCount(expenses)).toBe(12);
    // Applying the plan brings everyone to zero.
    const after = computeBalances(["a", "b", "c", "d"], expenses, plan);
    expect([...after.values()].every((v) => v === 0)).toBe(true);
  });
  it("pairs matching amounts directly", () => {
    const bal = new Map([["a", -500], ["b", -300], ["c", 300], ["d", 500]]);
    expect(settle(bal)).toEqual([{ from: "a", to: "d", amount: 500 }, { from: "b", to: "c", amount: 300 }]);
  });
  it("returns nothing when everyone is even", () => {
    expect(settle(new Map([["a", 0], ["b", 0]]))).toEqual([]);
  });
});

describe("parseAmount", () => {
  it.each([
    ["12", 1200],
    ["12,5", 1250],
    ["12.50", 1250],
    ["1.234,56", 123456],
    ["1,234.56", 123456],
    ["€ 7,10", 710],
    ["0,01", 1],
  ])("%s -> %i", (input, cents) => expect(parseAmount(input)).toBe(cents));
  it.each(["", "abc", "0", "1,2,3", "12.345", "-5"])("rejects %s", (input) => expect(parseAmount(input)).toBeNull());
});
