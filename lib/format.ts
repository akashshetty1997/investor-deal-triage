// Display formatting. Anything missing or non-finite renders as "—" so the UI never shows NaN.
const MINUS = "−"; // U+2212, reads better than a hyphen in money

const ok = (n: number | null): n is number => typeof n === "number" && Number.isFinite(n);

export function money(n: number | null): string {
  if (!ok(n)) return "—";
  const r = Math.round(n);
  return `${r < 0 ? MINUS : ""}$${Math.abs(r).toLocaleString("en-US")}`;
}

export function moneyShort(n: number | null): string {
  if (!ok(n)) return "—";
  if (Math.abs(n) < 1000) return money(n);
  const k = Math.round(Math.abs(n) / 1000);
  return `${n < 0 ? MINUS : ""}$${k.toLocaleString("en-US")}k`;
}

export function pct(n: number | null, digits = 0): string {
  if (!ok(n)) return "—";
  const s = (Math.abs(n) * 100).toFixed(digits);
  return `${n < 0 && Number(s) !== 0 ? MINUS : ""}${s}%`;
}
