import { expect, test } from "vitest";
import { money, moneyShort, pct } from "./format";

test("money", () => {
  expect(money(108252)).toBe("$108,252");
  expect(money(-4245.37)).toBe("−$4,245");
});

test("moneyShort", () => {
  expect(moneyShort(108252)).toBe("$108k");
  expect(moneyShort(69732)).toBe("$70k");
  expect(moneyShort(-1300)).toBe("−$1k");
  expect(moneyShort(950)).toBe("$950");
});

test("pct", () => {
  expect(pct(0.2338)).toBe("23%");
  expect(pct(0.1564, 1)).toBe("15.6%");
});

test("non-finite and null render as a dash", () => {
  expect(money(null)).toBe("—");
  expect(money(NaN)).toBe("—");
  expect(moneyShort(null)).toBe("—");
  expect(pct(Infinity)).toBe("—");
});
