import { expect, test } from "vitest";
import { DEFAULTS, onlyFor, parseAssumptions, toQuery } from "./assumptions";

test("empty → defaults", () => {
  expect(parseAssumptions({})).toEqual(DEFAULTS);
});

test("junk falls back, repeated param takes the first", () => {
  expect(parseAssumptions({ rate: "abc", down: "", hold: ["3", "9"] })).toEqual({ ...DEFAULTS, hold: 3 });
});

test("out of range clamps", () => {
  expect(parseAssumptions(new URLSearchParams("rate=-5&down=1e9&rep=99&arv=-50"))).toEqual({
    ...DEFAULTS,
    rate: 0,
    down: 100,
    rep: 50,
    arv: -20,
  });
});

test("toQuery omits defaults", () => {
  expect(toQuery(DEFAULTS)).toBe("");
  expect(toQuery({ ...DEFAULTS, rate: 6.5 }, { s: "rent" })).toBe("rate=6.5&s=rent");
});

test("mortgage rate and down payment only affect rentals (flips are cash)", () => {
  expect(onlyFor("rate")).toBe("rent");
  expect(onlyFor("down")).toBe("rent");
  expect(onlyFor("rep")).toBeNull();
});
