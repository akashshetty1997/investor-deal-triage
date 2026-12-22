import { expect, test } from "vitest";
import seed from "../data/properties.json";
import { DEFAULTS } from "./assumptions";
import { flip, type Property } from "./metrics";
import { assumptionSummary, maoBadge, parseView, summaryStrip, viewQuery } from "./view";
import { rank } from "./rank";

const byId = (id: string): Property => (seed as Property[]).find((p) => p.id === id)!;

test("parseView defaults and junk fall back", () => {
  expect(parseView({})).toEqual({ s: "flip", sort: "profit" });
  expect(parseView({ s: "xyz", sort: "nope" })).toEqual({ s: "flip", sort: "profit" });
  expect(parseView(new URLSearchParams("s=rent&sort=roi"))).toEqual({ s: "rent", sort: "roi" });
  expect(parseView({ s: ["rent", "flip"] })).toEqual({ s: "rent", sort: "profit" });
});

test("viewQuery omits defaults and keeps assumptions", () => {
  expect(viewQuery(DEFAULTS, { s: "flip", sort: "profit" })).toBe("");
  expect(viewQuery({ ...DEFAULTS, rate: 6.5 }, { s: "rent", sort: "profit" })).toBe("rate=6.5&s=rent");
  expect(viewQuery(DEFAULTS, { s: "flip", sort: "roi" })).toBe("sort=roi");
});

test("assumption summary", () => {
  expect(assumptionSummary(DEFAULTS)).toBe("7% rate · repairs 0% · ARV 0%");
  expect(assumptionSummary({ ...DEFAULTS, rate: 6.25, rep: 20, arv: -10 })).toBe("6.25% rate · repairs +20% · ARV −10%");
});

test("assumption summary per strategy shows only inputs that strategy uses", () => {
  expect(assumptionSummary(DEFAULTS, "rent")).toBe("7% rate · 25% down · repairs 0%");
  expect(assumptionSummary({ ...DEFAULTS, rep: 10, arv: -10 }, "flip")).toBe("repairs +10% · ARV −10% · 6-mo hold");
});
test("70% rule badge", () => {
  expect(maoBadge(flip(byId("P021"), DEFAULTS)!)).toEqual({ ok: true, text: "70% rule +$36k" });
  expect(maoBadge(flip(byId("P007"), DEFAULTS)!)).toEqual({ ok: false, text: "70% rule −$1k" });
});

const all = seed as Property[];
const strip = (s: "flip" | "rent", a = DEFAULTS) =>
  summaryStrip(rank(all, s, a), all.length).map(({ count, label, group }) => `${count} ${label}${group ? ` →${group}` : ""}`);

test("summary strip counts per strategy, with the group each number opens", () => {
  expect(strip("flip")).toEqual(["30 listings this week", "8 pass →pass", "14 skip →stress", "3 need a data check →check", "5 pending →pending"]);
  // Rental has no stress group, so "skip" opens Loses money
  expect(strip("rent")).toEqual(["30 listings this week", "19 pass →pass", "4 skip →loses", "2 need a data check →check", "5 pending →pending"]);
});

test("summary strip: the four counts always add up to the total", () => {
  for (const s of ["flip", "rent"] as const)
    for (const a of [DEFAULTS, { ...DEFAULTS, rate: 15, rep: 50, arv: -20 }, { ...DEFAULTS, rate: 0, down: 100 }]) {
      const [total, ...rest] = summaryStrip(rank(all, s, a), all.length);
      expect(rest.reduce((n, x) => n + x.count, 0)).toBe(total.count);
    }
});

test("summary strip follows the assumptions", () => {
  expect(strip("rent", { ...DEFAULTS, rate: 15 })[1]).toBe("5 pass →pass");
});

test("summary strip: singular label, and a zero opens nothing", () => {
  const one = summaryStrip(rank([byId("P007"), byId("P021")], "rent", DEFAULTS), 2);
  expect(one.find((x) => x.key === "check")).toEqual({ key: "check", count: 1, label: "needs a data check", group: "check" });
  expect(one.find((x) => x.key === "pending")).toEqual({ key: "pending", count: 0, label: "pending", group: null });
});
