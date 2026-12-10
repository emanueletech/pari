import { describe, expect, it } from "vitest";
import { guessCategory, isCategory } from "../shared/categories";

describe("categories", () => {
  it("guesses from titles in several languages", () => {
    const cases: [string, string | null][] = [
      ["Spesa Conad", "grocery"],
      ["Pizzeria da Mario", "food"],
      ["Bolletta luce", "bills"],
      ["Gasolio", "car"],
      ["Pieno benzina", "car"],
      ["Supercharger Tesla", "car"],
      ["Gas", "bills"],
      ["Treno Roma-Napoli", "transport"],
      ["Airbnb Lisbona", "lodging"],
      ["Affitto dicembre", "home"],
      ["Farmacia", "health"],
      ["Pannolini", "kids"],
      ["Crocchette gatto", "pets"],
      ["Regalo Elisa", "gifts"],
      ["Cinema", "fun"],
      ["Dinner at Joe's", "food"],
      ["Miete Dezember", "home"],
      ["Courses Leclerc", "grocery"],
      ["Barbiere", null],
      ["Timbro", null],
      ["Varie", null],
    ];
    for (const [title, want] of cases) expect(guessCategory(title), title).toBe(want);
  });
  it("validates ids", () => {
    expect(isCategory("food")).toBe(true);
    expect(isCategory("pizza")).toBe(false);
    expect(isCategory(null)).toBe(false);
  });
});
