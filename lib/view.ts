import { toQuery, type Assumptions } from "./assumptions";
import { moneyShort } from "./format";
import type { FlipResult } from "./metrics";
import type { FlipSort, Group, Ranked, Strategy } from "./rank";

export type View = { s: Strategy; sort: FlipSort };

export const GROUP_LABEL: Record<Group, string> = {
  top: "Top picks",
  pass: "Other deals that pass",
  check: "Check data",
  stress: "Profitable, but fails the stress test",
  loses: "Loses money",
  pending: "Pending — can't buy",
};

type Params = URLSearchParams | Record<string, string | string[] | undefined>;

const first = (sp: Params, k: string): string | undefined => {
  if (sp instanceof URLSearchParams) return sp.get(k) ?? undefined;
  const v = sp[k];
  return Array.isArray(v) ? v[0] : v;
};

export function parseView(sp: Params): View {
  return {
    s: first(sp, "s") === "rent" ? "rent" : "flip",
    sort: first(sp, "sort") === "roi" ? "roi" : "profit",
  };
}

// Strategy and sort ride along with the assumptions; defaults stay out of the URL.
export function viewQuery(a: Assumptions, v: View): string {
  const extra: Record<string, string> = {};
  if (v.s !== "flip") extra.s = v.s;
  if (v.sort !== "profit") extra.sort = v.sort;
  return toQuery(a, extra);
}

const signedPct = (n: number) => (n > 0 ? `+${n}%` : n < 0 ? `−${-n}%` : "0%");

// Per strategy, only the inputs that strategy's math uses (flips are all cash; rentals ignore ARV).
export function assumptionSummary(a: Assumptions, s?: Strategy): string {
  if (s === "rent") return `${a.rate}% rate · ${a.down}% down · repairs ${signedPct(a.rep)}`;
  if (s === "flip") return `repairs ${signedPct(a.rep)} · ARV ${signedPct(a.arv)} · ${a.hold}-mo hold`;
  return `${a.rate}% rate · repairs ${signedPct(a.rep)} · ARV ${signedPct(a.arv)}`;
}

export function maoBadge(f: FlipResult): { ok: boolean; text: string } {
  const ok = f.maoGap >= 0;
  return { ok, text: `70% rule ${ok ? "+" : ""}${moneyShort(f.maoGap)}` };
}

export type StripItem = { key: "total" | "pass" | "skip" | "check" | "pending"; count: number; label: string; group: Group | null };

// The one-line "this week" summary above the top 3. The four group counts add up to the total;
// each non-zero one opens its group. "Skip" opens the stress-test group, or Loses money when there is none.
export function summaryStrip(ranked: Ranked[], total: number): StripItem[] {
  const n = (...g: Group[]) => ranked.filter((r) => g.includes(r.group)).length;
  const item = (key: StripItem["key"], count: number, label: string, group: Group): StripItem => ({
    key,
    count,
    label,
    group: count ? group : null,
  });
  const check = n("check");
  return [
    { key: "total", count: total, label: "listings this week", group: null },
    item("pass", n("top", "pass"), "pass", "pass"),
    item("skip", n("stress", "loses"), "skip", n("stress") ? "stress" : "loses"),
    item("check", check, check === 1 ? "needs a data check" : "need a data check", "check"),
    item("pending", n("pending"), "pending", "pending"),
  ];
}
