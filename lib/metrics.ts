import { FIXED, taxRateFor, type Assumptions } from "./assumptions";

// Field names match data/properties.json and the properties table.
export type Property = {
  id: string;
  address: string;
  city: string;
  state: string;
  zip: string | null;
  property_type: string;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  year_built: number | null;
  lot_sqft: number | null;
  list_price: number | null;
  arv_estimate: number | null;
  repair_estimate: number | null;
  rent_estimate_monthly: number | null;
  days_listed: number | null;
  status: string;
  source: string | null;
};

export type FlipResult = {
  arv: number;
  repairs: number;
  buyClosing: number;
  carry: number;
  sellCosts: number;
  cashIn: number;
  netProfit: number;
  roi: number;
  mao: number;
  maoGap: number;
  stressProfit: number;
  taxRate: number;
};

export type RentalResult = {
  repairs: number;
  gross: number;
  noi: number;
  capRate: number;
  loan: number;
  debtService: number;
  cashIn: number;
  cashFlow: number;
  coc: number;
  dscr: number | null;
  taxRate: number;
};

const num = (v: number | null): v is number => typeof v === "number" && Number.isFinite(v);

// Usable estimates: ARV and rent must be positive; zero repairs (turnkey) is fine, negative is not.
export const okArv = (v: number | null): v is number => num(v) && v > 0;
export const okRepairs = (v: number | null): v is number => num(v) && v >= 0;
export const okRent = (v: number | null): v is number => num(v) && v > 0;

export function isValid(p: Property): boolean {
  return num(p.list_price) && p.list_price > 0;
}

// Renovate-and-resell, all cash (spec §5).
export function flip(p: Property, a: Assumptions): FlipResult | null {
  if (!isValid(p) || !okArv(p.arv_estimate) || !okRepairs(p.repair_estimate)) return null;
  const price = p.list_price!;
  const arv = p.arv_estimate * (1 + a.arv / 100);
  const repairs = p.repair_estimate * (1 + a.rep / 100);
  const taxRate = taxRateFor(p.state).rate;
  const sellPct = a.sell / 100;

  const buyClosing = FIXED.buyClosingPct * price;
  const carry = a.hold * (((taxRate + FIXED.insurancePct) * price) / 12 + FIXED.utilitiesMo);
  const sellCosts = sellPct * arv;
  const cashIn = price + repairs + buyClosing + carry;
  const netProfit = arv - sellCosts - cashIn;
  const mao = FIXED.maoPct * arv - repairs;
  const stressProfit =
    FIXED.stressArv * arv * (1 - sellPct) - (price + FIXED.stressRepairs * repairs + buyClosing + carry);

  return {
    arv,
    repairs,
    buyClosing,
    carry,
    sellCosts,
    cashIn,
    netProfit,
    roi: netProfit / cashIn,
    mao,
    maoGap: mao - price,
    stressProfit,
    taxRate,
  };
}

// Buy-and-hold, financed, year 1, pre-tax (spec §5). Cap rate = NOI / price.
export function rental(p: Property, a: Assumptions): RentalResult | null {
  if (!isValid(p) || !okRent(p.rent_estimate_monthly) || !okRepairs(p.repair_estimate)) return null;
  const price = p.list_price!;
  const repairs = p.repair_estimate * (1 + a.rep / 100);
  const taxRate = taxRateFor(p.state).rate;

  const gross = 12 * p.rent_estimate_monthly;
  const noi =
    gross * (1 - FIXED.vacancy) - gross * (FIXED.mgmt + FIXED.maintCapex) - (taxRate + FIXED.insurancePct) * price;
  const loan = price * (1 - a.down / 100);
  const n = FIXED.years * 12;
  const i = a.rate / 100 / 12;
  const debtService = i === 0 ? (loan / n) * 12 : (12 * loan * i) / (1 - (1 + i) ** -n);
  const cashIn = (a.down / 100) * price + FIXED.buyClosingPct * price + repairs;
  const cashFlow = noi - debtService;

  return {
    repairs,
    gross,
    noi,
    capRate: noi / price,
    loan,
    debtService,
    cashIn,
    cashFlow,
    coc: cashFlow / cashIn,
    dscr: debtService > 0 ? noi / debtService : null,
    taxRate,
  };
}
