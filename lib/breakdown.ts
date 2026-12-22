import { FIXED, taxRateFor, type Assumptions } from "./assumptions";
import { money, pct } from "./format";
import type { FlipResult, Property, RentalResult } from "./metrics";

// One line of the deal breakdown: what it is, how it was computed (with the numbers), the result.
export type Line = { label: string; detail: string; value: string; strong?: boolean };

const adjusted = (est: number, adj: number) =>
  adj === 0 ? "estimate" : `est. ${money(est)} × (1 ${adj > 0 ? "+" : "−"} ${Math.abs(adj)}%)`;

const taxText = (state: string) => {
  const t = taxRateFor(state);
  return `${pct(t.rate, 1)} tax${t.estimatedDefault ? " (default)" : ""}`;
};

const signed = (n: number) => (n > 0 ? `+${money(n)}` : money(n));

export function flipLines(p: Property, f: FlipResult, a: Assumptions): Line[] {
  const price = p.list_price!;
  return [
    { label: "Purchase price", detail: "list price", value: money(price) },
    { label: "After-repair value", detail: adjusted(p.arv_estimate!, a.arv), value: money(f.arv) },
    { label: "Repairs", detail: adjusted(p.repair_estimate!, a.rep), value: money(f.repairs) },
    { label: "Buy closing", detail: `${pct(FIXED.buyClosingPct)} of ${money(price)}`, value: money(f.buyClosing) },
    {
      label: "Holding",
      detail: `${a.hold} mo × ((${taxText(p.state)} + ${pct(FIXED.insurancePct, 1)} ins.) × ${money(price)} / 12 + ${money(FIXED.utilitiesMo)})`,
      value: money(f.carry),
    },
    { label: "Selling costs", detail: `${a.sell}% of ${money(f.arv)} ARV`, value: money(f.sellCosts) },
    { label: "Total cash in", detail: "price + repairs + closing + holding", value: money(f.cashIn) },
    {
      label: "Net profit",
      detail: `${money(f.arv)} − ${money(f.sellCosts)} − ${money(f.cashIn)}`,
      value: money(f.netProfit),
      strong: true,
    },
    { label: "ROI", detail: `${money(f.netProfit)} / ${money(f.cashIn)}`, value: pct(f.roi, 1), strong: true },
    {
      label: "70% rule",
      detail: `${FIXED.maoPct.toFixed(2)} × ${money(f.arv)} − ${money(f.repairs)} = ${money(f.mao)} vs ${money(price)} price`,
      value: signed(f.maoGap),
    },
    { label: "Stress test", detail: "repairs +20%, ARV −10%", value: money(f.stressProfit) },
  ];
}

export function rentalLines(p: Property, r: RentalResult, a: Assumptions): Line[] {
  const price = p.list_price!;
  const t = taxRateFor(p.state);
  return [
    { label: "Gross rent", detail: `est. ${money(p.rent_estimate_monthly!)}/mo × 12`, value: money(r.gross) },
    { label: "Vacancy", detail: `${pct(FIXED.vacancy)} of gross rent`, value: money(-FIXED.vacancy * r.gross) },
    {
      label: "Management + maintenance",
      detail: `${pct(FIXED.mgmt)} + ${pct(FIXED.maintCapex)} of gross rent`,
      value: money(-(FIXED.mgmt + FIXED.maintCapex) * r.gross),
    },
    {
      label: "Tax + insurance",
      detail: `(${pct(t.rate, 1)}${t.estimatedDefault ? " default" : ""} + ${pct(FIXED.insurancePct, 1)}) × ${money(price)}`,
      value: money(-(t.rate + FIXED.insurancePct) * price),
    },
    { label: "NOI", detail: "net operating income per year", value: money(r.noi), strong: true },
    { label: "Cap rate", detail: `NOI / ${money(price)} price`, value: pct(r.capRate, 1) },
    {
      label: "Debt service",
      detail: `${money(r.loan)} loan: ${a.down}% down, ${a.rate}%, ${FIXED.years} yr`,
      value: money(-r.debtService),
    },
    {
      label: "Cash flow",
      detail: "NOI − debt service",
      value: `${money(r.cashFlow)}/yr (${money(r.cashFlow / 12)}/mo)`,
      strong: true,
    },
    { label: "Cash in", detail: `${a.down}% down + ${pct(FIXED.buyClosingPct)} closing + repairs`, value: money(r.cashIn) },
    { label: "Cash-on-cash", detail: `${money(r.cashFlow)} / ${money(r.cashIn)}`, value: pct(r.coc, 1), strong: true },
    r.dscr === null
      ? { label: "DSCR", detail: "no mortgage", value: "—" }
      : { label: "DSCR", detail: "NOI / debt service", value: `${r.dscr.toFixed(2)}×` },
  ];
}
