import { expect, test } from "vitest";
import seed from "../data/properties.json";
import { DEFAULTS } from "./assumptions";
import type { Property } from "./metrics";
import { flags, rank, thinMargin, type Group, type Ranked } from "./rank";
import { rental } from "./metrics";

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
  // profitable as listed, negative only in the stress case (netProfit desc)
  expect(ids(r, "stress")).toEqual(["P006", "P027", "P026", "P002", "P015", "P003", "P020", "P013", "P030", "P005"]);
  expect(ids(r, "loses")).toEqual(["P018", "P016", "P014", "P010"]);
  expect(r).toHaveLength(30);
});

test("output follows group order", () => {
  const order = ["top", "pass", "stress", "check", "loses", "pending"];
  const groups = rank(all, "rent", DEFAULTS).map((x) => order.indexOf(x.group));
  expect(groups).toEqual([...groups].sort((a, b) => a - b));
});

test("flip by ROI", () => {
  expect(ids(rank(all, "flip", DEFAULTS, "roi"), "top")).toEqual(["P023", "P021", "P004"]);
});

test("rent groups on seed", () => {
  const r = rank(all, "rent", DEFAULTS);
  expect(ids(r, "top")).toEqual(["P021", "P004", "P024"]);
  expect(ids(r, "check")).toEqual(["P029", "P007"]); // coc desc: 11.6% / 1.5%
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
  expect(p.reason).toBe("Under contract — can't buy; 5 beds in 1,453 sq ft");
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

test("reasons explain the rank, not the headline", () => {
  const f = rank(all, "flip", DEFAULTS);
  expect(f[0].reason).toBe("Most profit of 8 flips that pass, $27k ahead of #2; still $70k if repairs run 20% over and ARV is 10% lower");
  expect(f[1].reason).toMatch(/^\$27k less profit than #1; still /);
  expect(rank(all, "flip", DEFAULTS, "roi")[0].reason).toMatch(/^Best ROI of 8 flips that pass, 3\.8 pts ahead of #2; /);
  expect(rank(all, "rent", DEFAULTS)[0].reason).toBe(
    "Best cash-on-cash of 19 rentals that pass, 5.2 pts ahead of #2; covers the mortgage 2.6×",
  );
});
test("thin-margin rental says so in its reason", () => {
  const r = rank(all, "rent", DEFAULTS).find((x) => x.property.id === "P020")!;
  expect(r.position).toBe(18);
  expect(r.reason).toBe("0.9 pts lower cash-on-cash than #17; thin margin: covers the mortgage only 1.04× (lenders usually want 1.2×)");
});
test("thinMargin is DSCR below 1.2 with a mortgage", () => {
  expect(thinMargin(rental(byId("P020"), DEFAULTS))).toBe(true);
  expect(thinMargin(rental(byId("P021"), DEFAULTS))).toBe(false);
  expect(thinMargin(rental(byId("P020"), { ...DEFAULTS, down: 100 }))).toBe(false);
  expect(thinMargin(null)).toBe(false);
});
test("only passing deal and ties", () => {
  expect(rank([byId("P021")], "flip", DEFAULTS)[0].reason).toMatch(/^The only flip that passes; still /);
  const base = byId("P021");
  const r = rank([{ ...base, id: "P900" }, { ...base, id: "P899" }], "flip", DEFAULTS);
  expect(r[1].reason).toMatch(/^Tied with #1 on profit; /);
});
test("stress-only failure reason", () => {
  const f = rank(all, "flip", DEFAULTS).find((x) => x.property.id === "P006")!;
  expect(f.reason).toBe("$20k profit as listed, but loses $5k if repairs run 20% over and ARV is 10% lower");
});

test("rent reason with no mortgage", () => {
  expect(rank(all, "rent", { ...DEFAULTS, down: 100 })[0].reason).toMatch(/; no mortgage$/);
});

test("loses reasons", () => {
  const f = rank(all, "flip", DEFAULTS).find((x) => x.property.id === "P010")!;
  expect(f.reason).toBe("Loses $53k as listed, $87k if repairs run 20% over and ARV is 10% lower");
  const r = rank(all, "rent", DEFAULTS).find((x) => x.property.id === "P010")!;
  expect(r.reason).toBe("Cash flow is −$354/mo after the mortgage");
});

test("positions", () => {
  const r = rank(all, "flip", DEFAULTS);
  expect(r.slice(0, 8).map((x) => x.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  expect(r[8].position).toBeNull();
});

test("ARV flag says below for a low outlier", () => {
  const base = byId("P021");
  const data = Array.from({ length: 10 }, (_, i) => ({ ...base, id: `X${i}`, sqft: 2000, arv_estimate: 300000 + i * 2000 }));
  data.push({ ...base, id: "LOW", sqft: 2000, arv_estimate: 200000 });
  expect(flags(data.at(-1)!, data, "flip").map((f) => f.text)).toEqual([
    "After-repair value of $100/sq ft is far below similar listings (typical $154)",
  ]);
});

test("ARV baseline ignores invalid listings", () => {
  const data = withChange("P021", { list_price: 0, arv_estimate: 10_000_000 });
  expect(flags(byId("P029"), data, "flip").map((f) => f.kind)).toEqual(["property", "arv"]);
});

test("negative repairs or non-positive ARV/rent are unusable, not a top deal", () => {
  const neg = rank(withChange("P010", { repair_estimate: -200000 }), "flip", DEFAULTS).find((x) => x.property.id === "P010")!;
  expect(neg.group).toBe("check");
  expect(neg.reason).toBe("Repair estimate is negative");
  const arv0 = rank(withChange("P021", { arv_estimate: 0 }), "flip", DEFAULTS).find((x) => x.property.id === "P021")!;
  expect(arv0.reason).toBe("After-repair value is zero or negative");
  const rent0 = rank(withChange("P021", { rent_estimate_monthly: -5 }), "rent", DEFAULTS).find((x) => x.property.id === "P021")!;
  expect(rent0.reason).toBe("Rent estimate is zero or negative");
});

test("ties break by id ascending", () => {
  const base = byId("P021");
  const r = rank([{ ...base, id: "P900" }, { ...base, id: "P899" }], "flip", DEFAULTS);
  expect(r.map((x) => x.property.id)).toEqual(["P899", "P900"]);
});

test("null metric sorts last within its group", () => {
  const r = rank(withChange("P021", { arv_estimate: null }), "flip", DEFAULTS);
  expect(ids(r, "check")).toEqual(["P007", "P029", "P019", "P021"]);
});
