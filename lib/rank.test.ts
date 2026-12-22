import { expect, test } from "vitest";
import seed from "../data/properties.json";
import { DEFAULTS } from "./assumptions";
import type { Property } from "./metrics";
import { flags, rank, type Group, type Ranked } from "./rank";

const all = seed as Property[];
const byId = (id: string): Property => all.find((p) => p.id === id)!;
const ids = (r: Ranked[], g: Group) => r.filter((x) => x.group === g).map((x) => x.property.id);
const withChange = (id: string, change: Partial<Property>) => all.map((p) => (p.id === id ? { ...p, ...change } : p));

test("flip groups on seed", () => {
  const r = rank(all, "flip", DEFAULTS);
  expect(ids(r, "top")).toEqual(["P021", "P023", "P011"]);
  expect(ids(r, "pass")).toEqual(["P004", "P017", "P008", "P001", "P024"]);
  expect(ids(r, "check")).toEqual(["P007", "P029", "P019"]); // netProfit desc: 90,036 / 85,332 / −34,196
  expect(ids(r, "pending").sort()).toEqual(["P009", "P012", "P022", "P025", "P028"]);
  expect(ids(r, "loses")).toHaveLength(14);
  expect(r).toHaveLength(30);
});

test("output follows group order", () => {
  const order = ["top", "pass", "check", "loses", "pending"];
  const groups = rank(all, "rent", DEFAULTS).map((x) => order.indexOf(x.group));
  expect(groups).toEqual([...groups].sort((a, b) => a - b));
});

test("flip by ROI", () => {
  expect(ids(rank(all, "flip", DEFAULTS, "roi"), "top")).toEqual(["P023", "P021", "P004"]);
});

test("rent groups on seed", () => {
  const r = rank(all, "rent", DEFAULTS);
  expect(ids(r, "top")).toEqual(["P021", "P004", "P024"]);
  expect(ids(r, "check").sort()).toEqual(["P007", "P029"]);
  expect(ids(r, "loses").sort()).toEqual(["P002", "P005", "P010", "P019"]);
});

test("ARV flag is flip-only", () => {
  expect(flags(byId("P019"), all, "flip").map((f) => f.kind)).toEqual(["arv"]);
  expect(flags(byId("P019"), all, "rent")).toEqual([]);
});

test("P029 flag texts", () => {
  expect(flags(byId("P029"), all, "flip").map((f) => f.text)).toEqual([
    "4 beds in 872 sq ft",
    "After-repair value of $409/sq ft is far above similar listings (typical $124)",
  ]);
  expect(flags(byId("P029"), all, "rent").map((f) => f.text)).toEqual(["4 beds in 872 sq ft"]);
});

test("P007 flag text", () => {
  expect(flags(byId("P007"), all, "rent")[0].text).toBe("5 beds in 1,299 sq ft");
});

test("unflagged listing has no flags", () => {
  expect(flags(byId("P021"), all, "flip")).toEqual([]);
});

test("pending beats check (P028)", () => {
  const p = rank(all, "flip", DEFAULTS).find((x) => x.property.id === "P028")!;
  expect(p.group).toBe("pending");
  expect(p.flags).toHaveLength(1);
  expect(p.reason).toBe("Under contract — can't buy");
});

test("missing ARV → check with reason, still rentable", () => {
  const data = withChange("P021", { arv_estimate: null });
  const f = rank(data, "flip", DEFAULTS).find((x) => x.property.id === "P021")!;
  expect(f.group).toBe("check");
  expect(f.reason).toBe("Missing after-repair value");
  expect(rank(data, "rent", DEFAULTS).find((x) => x.property.id === "P021")!.group).toBe("top");
});

test("missing repairs is flagged for both strategies", () => {
  const data = withChange("P021", { repair_estimate: null });
  for (const s of ["flip", "rent"] as const) {
    const r = rank(data, s, DEFAULTS).find((x) => x.property.id === "P021")!;
    expect(r.group).toBe("check");
    expect(r.reason).toBe("Missing repair estimate");
  }
});

test("missing estimate beats pending", () => {
  const data = withChange("P012", { rent_estimate_monthly: null });
  expect(rank(data, "rent", DEFAULTS).find((x) => x.property.id === "P012")!.group).toBe("check");
});

test("invalid price excluded", () => {
  expect(rank(withChange("P021", { list_price: 0 }), "flip", DEFAULTS)).toHaveLength(29);
});

test("P021 reasons", () => {
  expect(rank(all, "flip", DEFAULTS)[0].reason).toBe(
    "$108k profit, still $70k if repairs run 20% over and ARV is 10% lower",
  );
  expect(rank(all, "rent", DEFAULTS)[0].reason).toBe(
    "$1,521/mo cash flow, 23% cash-on-cash, covers the mortgage 2.6×",
  );
});

test("rent reason with no mortgage", () => {
  expect(rank(all, "rent", { ...DEFAULTS, down: 100 })[0].reason).toMatch(/, no mortgage$/);
});

test("loses reasons", () => {
  const f = rank(all, "flip", DEFAULTS).find((x) => x.property.id === "P010")!;
  expect(f.reason).toBe("Loses $87k if repairs run 20% over and ARV is 10% lower");
  const r = rank(all, "rent", DEFAULTS).find((x) => x.property.id === "P010")!;
  expect(r.reason).toBe("Cash flow is −$354/mo after the mortgage");
});

test("positions", () => {
  const r = rank(all, "flip", DEFAULTS);
  expect(r.slice(0, 8).map((x) => x.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  expect(r[8].position).toBeNull();
});
