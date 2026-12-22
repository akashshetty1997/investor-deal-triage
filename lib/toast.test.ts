import { expect, test } from "vitest";
import { shortlistToast, toastReducer, undoOf, TOAST_MS } from "./toast";

test("adding shows a confirmation with no undo", () => {
  expect(shortlistToast("P021", "754 Mesquite Dr", true)).toEqual({ text: "Added 754 Mesquite Dr to your shortlist", undo: null, error: false });
});

test("removing shows an Undo that puts the listing back", () => {
  const t = shortlistToast("P021", "754 Mesquite Dr", false);
  expect(t.text).toBe("Removed 754 Mesquite Dr from your shortlist");
  expect(t.undo).toEqual({ propertyId: "P021", name: "754 Mesquite Dr", on: true });
});

test("undo re-adds, and its confirmation has no undo of its own", () => {
  const undo = shortlistToast("P021", "754 Mesquite Dr", false).undo!;
  const { toggle, ok, failed } = undoOf(undo);
  expect(toggle).toEqual(["P021", true]);
  expect(ok).toEqual({ text: "Added 754 Mesquite Dr back to your shortlist", undo: null, error: false });
  expect(failed).toEqual({ text: "Couldn't put 754 Mesquite Dr back. Try the star again.", undo: null, error: true });
});

test("one toast at a time: the newest replaces the old", () => {
  const a = { id: 1, ...shortlistToast("P1", "A", true) };
  const b = { id: 2, ...shortlistToast("P2", "B", false) };
  expect(toastReducer(toastReducer(null, { type: "show", toast: a }), { type: "show", toast: b })).toBe(b);
});

test("a stale timer never closes a newer toast", () => {
  const b = { id: 2, ...shortlistToast("P2", "B", false) };
  expect(toastReducer(b, { type: "dismiss", id: 1 })).toBe(b);
  expect(toastReducer(b, { type: "dismiss", id: 2 })).toBeNull();
});

test("auto-dismiss is within the 3–5 s guideline", () => {
  expect(TOAST_MS).toBeGreaterThanOrEqual(3000);
  expect(TOAST_MS).toBeLessThanOrEqual(5000);
});
