import { expect, test } from "vitest";
import seed from "../data/properties.json";
import { DEFAULTS } from "./assumptions";
import { compareRows, type Pair } from "./compare";
import type { Property } from "./metrics";
import { rank } from "./rank";

const all = seed as Property[];
const flips = rank(all, "flip", DEFAULTS);
const rents = rank(all, "rent", DEFAULTS);
const pair = (id: string): Pair => ({
  flip: flips.find((x) => x.property.id === id)!,
  rent: rents.find((x) => x.property.id === id)!,
});
const row = (rows: ReturnType<typeof compareRows>, label: string) => rows.find((r) => r.label === label)!;

test("rows and cells for two listings", () => {
  const rows = compareRows([pair("P021"), pair("P010")]);
  expect(rows.map((r) => r.label)).toEqual([
    "Address",
    "Price",
    "ARV (est.)",
    "Repairs (est.)",
    "Rent (est.)",
    "Net profit",
    "ROI",
    "70% rule gap",
    "Stress profit",
    "Cap rate",
    "Cash flow/mo",
    "Cash-on-cash",
    "DSCR",
    "Data flags",
    "As a flip",
    "As a rental",
  ]);
  expect(row(rows, "Address").cells).toEqual(["754 Mesquite Dr, Dallas", "8936 Ash Blvd, Houston"]);
  expect(row(rows, "Net profit")).toEqual({ label: "Net profit", cells: ["$108,252", "−$53,092"], best: 0 });
  expect(row(rows, "Cash flow/mo").cells).toEqual(["$1,521", "−$354"]);
  expect(row(rows, "DSCR").cells).toEqual(["2.61×", "0.72×"]);
  expect(row(rows, "As a flip").cells).toEqual(["#1 pick", "Loses money"]);
  expect(row(rows, "Price").best).toBeNull(); // inputs have no "better" direction
});

test("best picks the higher value, whichever column it is in", () => {
  expect(row(compareRows([pair("P010"), pair("P021")]), "ROI").best).toBe(1);
});

test("flags are listed in plain words, or None", () => {
  const rows = compareRows([pair("P021"), pair("P029")]);
  expect(row(rows, "Data flags").cells).toEqual([
    "None",
    "4 beds in 872 sq ft; After-repair value of $409/sq ft is far above similar listings (typical $124)",
  ]);
});

test("a single listing has no best", () => {
  expect(row(compareRows([pair("P021")]), "Net profit").best).toBeNull();
});

test("missing metric shows a dash and is never best", () => {
  const data = all.map((p) => (p.id === "P021" ? { ...p, arv_estimate: null } : p));
  const f = rank(data, "flip", DEFAULTS);
  const r = rank(data, "rent", DEFAULTS);
  const p = (id: string): Pair => ({ flip: f.find((x) => x.property.id === id)!, rent: r.find((x) => x.property.id === id)! });
  const rows = compareRows([p("P021"), p("P010")]);
  expect(row(rows, "Net profit")).toEqual({ label: "Net profit", cells: ["—", "−$53,092"], best: 1 });
});
