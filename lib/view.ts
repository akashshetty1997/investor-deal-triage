import { toQuery, type Assumptions } from "./assumptions";
import { moneyShort } from "./format";
import type { FlipResult } from "./metrics";
import type { FlipSort, Group, Strategy } from "./rank";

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
