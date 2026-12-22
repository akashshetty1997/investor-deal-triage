import { expect, test } from "vitest";
import { isPropertyId, isUuid, vidCookieOptions, VID_COOKIE } from "./visitor";

test("accepts a real UUID", () => {
  expect(isUuid(crypto.randomUUID())).toBe(true);
  expect(isUuid("123E4567-E89B-12D3-A456-426614174000")).toBe(true);
});

test("rejects anything else", () => {
  for (const bad of ["not-a-uuid", "", undefined, null, 42, "123e4567-e89b-12d3-a456-42661417400", "'; drop table shortlist;--"]) {
    expect(isUuid(bad)).toBe(false);
  }
});

test("property id must be a 1–20 character string", () => {
  expect(isPropertyId("P021")).toBe(true);
  expect(isPropertyId("")).toBe(false);
  expect(isPropertyId("x".repeat(21))).toBe(false);
  expect(isPropertyId(21)).toBe(false);
});

test("cookie settings", () => {
  expect(VID_COOKIE).toBe("nw_vid");
  expect(vidCookieOptions).toMatchObject({ httpOnly: true, sameSite: "lax", maxAge: 31536000, path: "/" });
});
