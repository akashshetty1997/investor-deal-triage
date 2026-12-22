import { expect, test } from "vitest";
import seed from "../data/properties.json";
import { DEFAULTS } from "./assumptions";
import { flip, type Property } from "./metrics";
import { assumptionSummary, maoBadge, parseView, viewQuery } from "./view";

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
