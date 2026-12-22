import { expect, test } from "vitest";
import seed from "../data/properties.json";
import { DEFAULTS, snap } from "./assumptions";
import { flipLines, rentalLines } from "./breakdown";
import { flip, rental, type Property } from "./metrics";

const byId = (id: string): Property => (seed as Property[]).find((p) => p.id === id)!;
const line = (lines: { label: string; detail: string; value: string }[], label: string) => {
  const l = lines.find((x) => x.label === label);
  if (!l) throw new Error(`no line "${label}" in ${lines.map((x) => x.label).join(", ")}`);
  return `${l.detail} · ${l.value}`;
};

test("snap rounds to the slider step and clamps", () => {
  expect(snap("rate", 6.4999999)).toBe(6.5);
  expect(snap("sell", 7.26)).toBe(7.5);
  expect(snap("down", 101)).toBe(100);
  expect(snap("rep", -23)).toBe(-20);
});

test("P021 flip breakdown lines", () => {
  const p = byId("P021");
  const l = flipLines(p, flip(p, DEFAULTS)!, DEFAULTS);
  expect(line(l, "Purchase price")).toBe("list price · $189,000");
  expect(line(l, "After-repair value")).toBe("estimate · $360,000");
  expect(line(l, "Repairs")).toBe("estimate · $27,000");
  expect(line(l, "Buy closing")).toBe("2% of $189,000 · $3,780");
  expect(line(l, "Holding")).toBe("6 mo × ((1.8% tax + 0.6% ins.) × $189,000 / 12 + $150) · $3,168");
  expect(line(l, "Selling costs")).toBe("8% of $360,000 ARV · $28,800");
  expect(line(l, "Total cash in")).toBe("price + repairs + closing + holding · $222,948");
  expect(line(l, "Net profit")).toBe("$360,000 − $28,800 − $222,948 · $108,252");
  expect(line(l, "ROI")).toBe("$108,252 / $222,948 · 48.6%");
  expect(line(l, "70% rule")).toBe("0.70 × $360,000 − $27,000 = $225,000 vs $189,000 price · +$36,000");
  expect(line(l, "Stress test")).toBe("repairs +20%, ARV −10% · $69,732");
});

test("adjusted estimates show their adjustment", () => {
  const p = byId("P021");
  const a = { ...DEFAULTS, rep: 20, arv: -10 };
  const l = flipLines(p, flip(p, a)!, a);
  expect(line(l, "Repairs")).toBe("est. $27,000 × (1 + 20%) · $32,400");
  expect(line(l, "After-repair value")).toBe("est. $360,000 × (1 − 10%) · $324,000");
});

test("P021 rental breakdown lines", () => {
  const p = byId("P021");
  const l = rentalLines(p, rental(p, DEFAULTS)!, DEFAULTS);
  expect(line(l, "Gross rent")).toBe("est. $3,840/mo × 12 · $46,080");
  expect(line(l, "Vacancy")).toBe("8% of gross rent · −$3,686");
  expect(line(l, "Management + maintenance")).toBe("8% + 10% of gross rent · −$8,294");
  expect(line(l, "Tax + insurance")).toBe("(1.8% + 0.6%) × $189,000 · −$4,536");
  expect(line(l, "NOI")).toBe("net operating income per year · $29,563");
  expect(line(l, "Cap rate")).toBe("NOI / $189,000 price · 15.6%");
  expect(line(l, "Debt service")).toBe("$141,750 loan: 25% down, 7%, 30 yr · −$11,317");
  expect(line(l, "Cash flow")).toBe("NOI − debt service · $18,246/yr ($1,521/mo)");
  expect(line(l, "Cash in")).toBe("25% down + 2% closing + repairs · $78,030");
  expect(line(l, "Cash-on-cash")).toBe("$18,246 / $78,030 · 23.4%");
  expect(line(l, "DSCR")).toBe("NOI / debt service · 2.61×");
});

test("no mortgage: DSCR shows a dash", () => {
  const p = byId("P021");
  const a = { ...DEFAULTS, down: 100 };
  expect(line(rentalLines(p, rental(p, a)!, a), "DSCR")).toBe("no mortgage · —");
});

test("unknown state marks the tax rate as a default", () => {
  const p = { ...byId("P021"), state: "ZZ" };
  expect(line(flipLines(p, flip(p, DEFAULTS)!, DEFAULTS), "Holding")).toContain("1.2% tax (default)");
});
