import type { Assumptions } from "./assumptions";
import { money, moneyShort, pct } from "./format";
import { flip, isValid, okArv, okRent, okRepairs, rental, type FlipResult, type Property, type RentalResult } from "./metrics";

export type Strategy = "flip" | "rent";
export type FlipSort = "profit" | "roi";
export type Group = "top" | "pass" | "check" | "loses" | "pending";
export type Flag = { kind: "property" | "arv" | "missing"; text: string };
export type Ranked = {
  property: Property;
  flip: FlipResult | null;
  rental: RentalResult | null;
  flags: Flag[];
  group: Group;
  position: number | null; // 1-based among top + pass, else null
  reason: string;
};

export const GROUP_ORDER: Group[] = ["top", "pass", "check", "loses", "pending"];

const MIN_SQFT_PER_BED = 300;
const ARV_Z_LIMIT = 2.5;
const STRESS_TEXT = "if repairs run 20% over and ARV is 10% lower";

const has = (v: number | null): v is number => typeof v === "number" && Number.isFinite(v);

// Mean, sample std and median of ARV $/sqft over valid listings that have both values.
function arvPsfStats(all: Property[]) {
  const xs = all
    .filter((p) => isValid(p) && okArv(p.arv_estimate) && has(p.sqft) && p.sqft > 0)
    .map((p) => p.arv_estimate! / p.sqft!);
  if (xs.length < 2) return null;
  const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
  const std = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / (xs.length - 1));
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return { mean, std, median };
}

// Property flags apply to both strategies; ARV flags to flip only, since rental math ignores ARV.
export function flags(p: Property, all: Property[], s: Strategy): Flag[] {
  const out: Flag[] = [];
  // An unusable estimate (missing, or a value that can't be right) blocks scoring for that strategy.
  const estimate = (v: number | null, ok: boolean, missing: string, bad: string) => {
    if (!ok) out.push({ kind: "missing", text: has(v) ? bad : missing });
  };
  if (s === "flip") {
    estimate(p.arv_estimate, okArv(p.arv_estimate), "Missing after-repair value", "After-repair value is zero or negative");
  }
  estimate(p.repair_estimate, okRepairs(p.repair_estimate), "Missing repair estimate", "Repair estimate is negative");
  if (s === "rent") {
    estimate(p.rent_estimate_monthly, okRent(p.rent_estimate_monthly), "Missing rent estimate", "Rent estimate is zero or negative");
  }

  if (has(p.beds) && has(p.sqft) && p.beds > 0 && p.sqft / p.beds < MIN_SQFT_PER_BED) {
    out.push({ kind: "property", text: `${p.beds} beds in ${p.sqft.toLocaleString("en-US")} sq ft` });
  }

  if (s === "flip" && okArv(p.arv_estimate) && has(p.sqft) && p.sqft > 0) {
    const st = arvPsfStats(all);
    const psf = p.arv_estimate / p.sqft;
    const z = st && st.std > 0 ? (psf - st.mean) / st.std : 0;
    if (st && Math.abs(z) > ARV_Z_LIMIT) {
      out.push({
        kind: "arv",
        text: `After-repair value of $${Math.round(psf)}/sq ft is far ${z > 0 ? "above" : "below"} similar listings (typical $${Math.round(st.median)})`,
      });
    }
  }
  return out;
}

function groupOf(p: Property, fl: Flag[], s: Strategy, f: FlipResult | null, r: RentalResult | null): Group {
  if (fl.some((x) => x.kind === "missing")) return "check";
  if (p.status === "Pending") return "pending";
  if (fl.length) return "check";
  const loses = s === "flip" ? f!.stressProfit < 0 : r!.cashFlow < 0;
  return loses ? "loses" : "pass";
}

function reasonOf(x: Omit<Ranked, "reason" | "position">, s: Strategy): string {
  const { group, flip: f, rental: r } = x;
  if (group === "check") return x.flags.map((fl) => fl.text).join("; ");
  if (group === "pending") return ["Under contract — can't buy", ...x.flags.map((fl) => fl.text)].join("; ");
  if (s === "flip") {
    if (group === "loses") return `Loses ${moneyShort(-f!.stressProfit)} ${STRESS_TEXT}`;
    return `${moneyShort(f!.netProfit)} profit, still ${moneyShort(f!.stressProfit)} ${STRESS_TEXT}`;
  }
  if (group === "loses") return `Cash flow is ${money(r!.cashFlow / 12)}/mo after the mortgage`;
  const cover = r!.dscr === null ? "no mortgage" : `covers the mortgage ${r!.dscr.toFixed(1)}×`;
  return `${money(r!.cashFlow / 12)}/mo cash flow, ${pct(r!.coc)} cash-on-cash, ${cover}`;
}

// Gate, then sort, then explain (spec §6). Invalid listings (no usable price) are excluded.
export function rank(all: Property[], s: Strategy, a: Assumptions, sort: FlipSort = "profit"): Ranked[] {
  const items = all.filter(isValid).map((p) => {
    const f = flip(p, a);
    const r = rental(p, a);
    const fl = flags(p, all, s);
    return { property: p, flip: f, rental: r, flags: fl, group: groupOf(p, fl, s, f, r) };
  });

  const metric = (x: (typeof items)[number]): number | null =>
    s === "flip" ? (x.flip ? (sort === "roi" ? x.flip.roi : x.flip.netProfit) : null) : (x.rental?.coc ?? null);

  items.sort((x, y) => {
    const g = GROUP_ORDER.indexOf(x.group) - GROUP_ORDER.indexOf(y.group);
    if (g) return g;
    const mx = metric(x);
    const my = metric(y);
    if (mx !== my) {
      if (mx === null) return 1;
      if (my === null) return -1;
      return my - mx;
    }
    return x.property.id.localeCompare(y.property.id);
  });

  let pos = 0;
  return items.map((x) => {
    const group: Group = x.group === "pass" && pos < 3 ? "top" : x.group;
    const position = x.group === "pass" ? ++pos : null;
    return { ...x, group, position, reason: reasonOf({ ...x, group }, s) };
  });
}
