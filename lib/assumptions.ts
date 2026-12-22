// The user-editable assumptions, in human units (rate 7 = 7%). Keys match the URL params.
export type Assumptions = { rate: number; down: number; rep: number; arv: number; sell: number; hold: number };

export const DEFAULTS: Assumptions = { rate: 7, down: 25, rep: 0, arv: 0, sell: 8, hold: 6 };

export const RANGES: Record<keyof Assumptions, [min: number, max: number]> = {
  rate: [0, 15],
  down: [0, 100],
  rep: [-20, 50],
  arv: [-20, 10],
  sell: [0, 15],
  hold: [1, 24],
};

// Fixed underwriting assumptions (spec §5). Tax and insurance rates are rough estimates.
export const FIXED = {
  buyClosingPct: 0.02,
  insurancePct: 0.006,
  utilitiesMo: 150,
  vacancy: 0.08,
  mgmt: 0.08,
  maintCapex: 0.1,
  maoPct: 0.7,
  years: 30,
  stressRepairs: 1.2,
  stressArv: 0.9,
  taxRates: { TX: 0.018, GA: 0.009, MO: 0.01, IN: 0.008, TN: 0.007 } as Record<string, number>,
  defaultTaxRate: 0.012,
};

export function taxRateFor(state: string): { rate: number; estimatedDefault: boolean } {
  const rate = FIXED.taxRates[state];
  return rate === undefined ? { rate: FIXED.defaultTaxRate, estimatedDefault: true } : { rate, estimatedDefault: false };
}

const KEYS = Object.keys(DEFAULTS) as (keyof Assumptions)[];

export function parseAssumptions(sp: URLSearchParams | Record<string, string | string[] | undefined>): Assumptions {
  const get = (k: string): string | undefined => {
    if (sp instanceof URLSearchParams) return sp.get(k) ?? undefined;
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const out = { ...DEFAULTS };
  for (const k of KEYS) {
    const raw = get(k)?.trim();
    const n = raw ? Number(raw) : NaN;
    if (!Number.isFinite(n)) continue;
    const [min, max] = RANGES[k];
    out[k] = Math.min(max, Math.max(min, n));
  }
  return out;
}

export function toQuery(a: Assumptions, extra: Record<string, string> = {}): string {
  const q = new URLSearchParams();
  for (const k of KEYS) if (a[k] !== DEFAULTS[k]) q.set(k, String(a[k]));
  for (const [k, v] of Object.entries(extra)) q.set(k, v);
  return q.toString();
}

// Flips are bought all cash, so financing inputs only change rental numbers.
export const onlyFor = (k: keyof Assumptions): "rent" | null => (k === "rate" || k === "down" ? "rent" : null);

export const STEPS: Record<keyof Assumptions, number> = { rate: 0.25, down: 5, rep: 5, arv: 5, sell: 0.5, hold: 1 };

// Round a slider value to its step and range, so the URL never carries float noise like 6.4999999.
export function snap(k: keyof Assumptions, v: number): number {
  const [min, max] = RANGES[k];
  const stepped = Math.round(v / STEPS[k]) * STEPS[k];
  return Math.min(max, Math.max(min, Number(stepped.toFixed(2))));
}
