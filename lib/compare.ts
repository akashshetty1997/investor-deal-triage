import { money, pct } from "./format";
import type { Ranked } from "./rank";
import { GROUP_LABEL } from "./view";

// One shortlisted listing, ranked under both strategies.
export type Pair = { flip: Ranked; rent: Ranked };
export type CompareRow = { label: string; cells: string[]; best: number | null };

const groupText = (r: Ranked) => (r.group === "top" ? `#${r.position} pick` : GROUP_LABEL[r.group]);

// Index of the highest non-null value, or null when there is nothing to compare.
function bestOf(values: (number | null)[]): number | null {
  if (values.length < 2) return null;
  let best: number | null = null;
  values.forEach((v, i) => {
    if (v !== null && Number.isFinite(v) && (best === null || v > values[best]!)) best = i;
  });
  return best;
}

const text = (label: string, cells: string[]): CompareRow => ({ label, cells, best: null });
const metric = (label: string, values: (number | null)[], fmt: (n: number | null) => string): CompareRow => ({
  label,
  cells: values.map(fmt),
  best: bestOf(values),
});

export function compareRows(items: Pair[]): CompareRow[] {
  const p = items.map((x) => x.flip.property);
  const f = items.map((x) => x.flip.flip);
  const r = items.map((x) => x.rent.rental);
  const flags = items.map((x) => [...new Set([...x.flip.flags, ...x.rent.flags].map((fl) => fl.text))]);
  return [
    text("Address", p.map((x) => `${x.address}, ${x.city}`)),
    text("Price", p.map((x) => money(x.list_price))),
    text("ARV (est.)", p.map((x) => money(x.arv_estimate))),
    text("Repairs (est.)", p.map((x) => money(x.repair_estimate))),
    text("Rent (est.)", p.map((x) => (x.rent_estimate_monthly === null ? "—" : `${money(x.rent_estimate_monthly)}/mo`))),
    metric("Net profit", f.map((x) => x?.netProfit ?? null), money),
    metric("ROI", f.map((x) => x?.roi ?? null), (n) => pct(n, 1)),
    metric("70% rule gap", f.map((x) => x?.maoGap ?? null), (n) => (n !== null && n > 0 ? `+${money(n)}` : money(n))),
    metric("Stress profit", f.map((x) => x?.stressProfit ?? null), money),
    metric("Cap rate", r.map((x) => x?.capRate ?? null), (n) => pct(n, 1)),
    metric("Cash flow/mo", r.map((x) => (x ? x.cashFlow / 12 : null)), money),
    metric("Cash-on-cash", r.map((x) => x?.coc ?? null), (n) => pct(n, 1)),
    metric("DSCR", r.map((x) => x?.dscr ?? null), (n) => (n === null ? "—" : `${n.toFixed(2)}×`)),
    text("Data flags", flags.map((x) => (x.length ? x.join("; ") : "None"))),
    text("As a flip", items.map((x) => groupText(x.flip))),
    text("As a rental", items.map((x) => groupText(x.rent))),
  ];
}
