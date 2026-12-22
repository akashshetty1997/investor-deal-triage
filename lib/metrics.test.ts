import { expect, test } from "vitest";
import seed from "../data/properties.json";
import { DEFAULTS, taxRateFor } from "./assumptions";
import { flip, isValid, rental, type Property } from "./metrics";

const all = seed as Property[];
const byId = (id: string): Property => all.find((p) => p.id === id)!;

test("P021 flip golden values", () => {
  const f = flip(byId("P021"), DEFAULTS)!;
  expect(f.buyClosing).toBeCloseTo(3780, 2);
  expect(f.carry).toBeCloseTo(3168, 2);
  expect(f.sellCosts).toBeCloseTo(28800, 2);
  expect(f.netProfit).toBeCloseTo(108252, 2);
  expect(f.roi).toBeCloseTo(0.4855, 4);
  expect(f.maoGap).toBeCloseTo(36000, 2);
  expect(f.stressProfit).toBeCloseTo(69732, 2);
});

test("P021 rental golden values", () => {
  const r = rental(byId("P021"), DEFAULTS)!;
  expect(r.noi).toBeCloseTo(29563.2, 2);
  expect(r.capRate).toBeCloseTo(0.1564, 4);
  expect(r.debtService).toBeCloseTo(11316.8, 1);
  expect(r.cashIn).toBeCloseTo(78030, 2);
  expect(r.cashFlow).toBeCloseTo(18246.4, 1);
  expect(r.coc).toBeCloseTo(0.2338, 4);
  expect(r.dscr!).toBeCloseTo(2.61, 2);
});

test("P007 profitable but misses 70% rule", () => {
  const f = flip(byId("P007"), DEFAULTS)!;
  expect(f.netProfit).toBeCloseTo(90036, 2);
  expect(f.maoGap).toBeCloseTo(-1300, 2);
  expect(f.roi).toBeCloseTo(0.2695, 4);
});

test("P010 loses on both", () => {
  expect(flip(byId("P010"), DEFAULTS)!.netProfit).toBeCloseTo(-53092, 2);
  const r = rental(byId("P010"), DEFAULTS)!;
  expect(r.noi).toBeCloseTo(11083.2, 2);
  expect(r.cashFlow).toBeCloseTo(-4245.37, 1);
});

test("rate 0 has no NaN", () => {
  expect(rental(byId("P021"), { ...DEFAULTS, rate: 0 })!.debtService).toBeCloseTo(4725, 2);
});

test("100% down: no debt, dscr null", () => {
  const r = rental(byId("P021"), { ...DEFAULTS, down: 100 })!;
  expect(r.debtService).toBe(0);
  expect(r.dscr).toBeNull();
  expect(r.cashIn).toBeCloseTo(219780, 2);
});

test("selling cost 8%→6% adds 0.02×ARV", () => {
  expect(flip(byId("P021"), { ...DEFAULTS, sell: 6 })!.netProfit).toBeCloseTo(108252 + 7200, 2);
});

test("repairs +20% applied to inputs", () => {
  const f = flip(byId("P021"), { ...DEFAULTS, rep: 20 })!;
  expect(f.repairs).toBeCloseTo(32400, 2);
  expect(f.netProfit).toBeCloseTo(102852, 2);
  expect(f.stressProfit).toBeCloseTo(63252, 2);
});

test("missing ARV → flip null, rental still computed", () => {
  const p = { ...byId("P021"), arv_estimate: null };
  expect(flip(p, DEFAULTS)).toBeNull();
  expect(rental(p, DEFAULTS)).not.toBeNull();
});

test("missing rent → rental null", () => {
  expect(rental({ ...byId("P021"), rent_estimate_monthly: null }, DEFAULTS)).toBeNull();
});

test("price ≤ 0 or null is invalid", () => {
  for (const v of [0, -1, null]) {
    const p = { ...byId("P021"), list_price: v };
    expect(isValid(p)).toBe(false);
    expect(flip(p, DEFAULTS)).toBeNull();
    expect(rental(p, DEFAULTS)).toBeNull();
  }
});

test("unknown state uses 1.2% default", () => {
  expect(taxRateFor("ZZ")).toEqual({ rate: 0.012, estimatedDefault: true });
});

test("ARV adjustment −10% applies to flip", () => {
  const f = flip(byId("P021"), { ...DEFAULTS, arv: -10 })!;
  expect(f.arv).toBeCloseTo(324000, 2);
  expect(f.netProfit).toBeCloseTo(75132, 2);
});

test("hold months drive carry", () => {
  const f = flip(byId("P021"), { ...DEFAULTS, hold: 12 })!;
  expect(f.carry).toBeCloseTo(6336, 2);
  expect(f.netProfit).toBeCloseTo(105084, 2);
});

test("stress profit uses the selling cost assumption", () => {
  expect(flip(byId("P021"), { ...DEFAULTS, sell: 6 })!.stressProfit).toBeCloseTo(76212, 2);
});

test("repairs adjustment applies to rental cash in", () => {
  expect(rental(byId("P021"), { ...DEFAULTS, rep: 20 })!.cashIn).toBeCloseTo(83430, 2);
});

test("negative repairs or non-positive ARV/rent → null", () => {
  expect(flip({ ...byId("P021"), repair_estimate: -1 }, DEFAULTS)).toBeNull();
  expect(rental({ ...byId("P021"), repair_estimate: -1 }, DEFAULTS)).toBeNull();
  expect(flip({ ...byId("P021"), arv_estimate: 0 }, DEFAULTS)).toBeNull();
  expect(rental({ ...byId("P021"), rent_estimate_monthly: 0 }, DEFAULTS)).toBeNull();
  expect(flip({ ...byId("P021"), repair_estimate: 0 }, DEFAULTS)).not.toBeNull(); // turnkey: zero repairs is fine
});
