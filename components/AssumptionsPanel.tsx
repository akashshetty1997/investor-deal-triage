"use client";

import { useId } from "react";
import { DEFAULTS, FIXED, onlyFor, RANGES, snap, STEPS, type Assumptions } from "@/lib/assumptions";
import { money, pct } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import type { Strategy } from "@/lib/rank";
import { cn } from "@/lib/utils";

const signed = (v: number) => (v > 0 ? `+${v}%` : v < 0 ? `−${-v}%` : "as listed");
const FIELDS: { k: keyof Assumptions; label: string; fmt: (v: number) => string }[] = [
  { k: "rate", label: "Mortgage rate", fmt: (v) => `${v}%` },
  { k: "down", label: "Down payment", fmt: (v) => `${v}%` },
  { k: "rep", label: "Repair estimates", fmt: signed },
  { k: "arv", label: "After-repair values", fmt: signed },
  { k: "sell", label: "Selling costs", fmt: (v) => `${v}% of ARV` },
  { k: "hold", label: "Flip hold time", fmt: (v) => `${v} mo` },
];

// Sliders change the ranking live (onChange); the URL is written once, on release (onCommit).
export function AssumptionsPanel({
  strategy,
  value,
  onChange,
  onCommit,
}: {
  strategy: Strategy;
  value: Assumptions;
  onChange: (a: Assumptions) => void;
  onCommit: (a: Assumptions) => void;
}) {
  const id = useId();
  const taxes = Object.entries(FIXED.taxRates)
    .map(([st, r]) => `${st} ${pct(r, 1)}`)
    .join(", ");

  return (
    <div className="space-y-5">
      {FIELDS.map(({ k, label, fmt }) => {
        // Inputs the current strategy ignores are greyed and locked (e.g. financing on a cash flip).
        const off = onlyFor(k) !== null && onlyFor(k) !== strategy;
        return (
          <div key={k} className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <label id={`${id}-${k}`} className={cn("text-sm font-medium", off && "text-muted-foreground")}>
                {label}
                {off && (
                  <span className="ml-2 rounded-full border px-2 py-0.5 text-xs font-normal">Rental only</span>
                )}
              </label>
              <span className="text-sm tabular-nums text-muted-foreground">{fmt(value[k])}</span>
            </div>
            <Slider
              disabled={off}
              aria-labelledby={`${id}-${k}`}
              aria-valuetext={fmt(value[k])}
              min={RANGES[k][0]}
              max={RANGES[k][1]}
              step={STEPS[k]}
              value={[value[k]]}
              onValueChange={([v]) => onChange({ ...value, [k]: snap(k, v) })}
              onValueCommit={([v]) => onCommit({ ...value, [k]: snap(k, v) })}
            />
          </div>
        );
      })}

      <Button
        variant="ghost"
        className="min-h-11"
        onClick={() => {
          onChange(DEFAULTS);
          onCommit(DEFAULTS);
        }}
      >
        Reset to defaults
      </Button>

      <details className="border-t pt-3 text-sm text-muted-foreground">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium text-foreground">Fixed assumptions</summary>
        <ul className="list-disc space-y-1 pl-5">
          <li>Buy closing costs {pct(FIXED.buyClosingPct)} of price</li>
          <li>Insurance {pct(FIXED.insurancePct, 1)} of price per year</li>
          <li>Utilities while flipping {money(FIXED.utilitiesMo)}/mo</li>
          <li>
            Rental: vacancy {pct(FIXED.vacancy)}, management {pct(FIXED.mgmt)}, maintenance + capex {pct(FIXED.maintCapex)}{" "}
            of gross rent; {FIXED.years}-year fixed mortgage
          </li>
          <li>Property tax: {taxes}; other states {pct(FIXED.defaultTaxRate, 1)}</li>
          <li>Flips are bought all cash. Stress test: repairs +20%, ARV −10%.</li>
        </ul>
        <p className="mt-2">
          Tax and insurance rates are rough estimates. HOA dues are not in the data (assumed $0). Duplex rent is the total
          for both units.
        </p>
      </details>
    </div>
  );
}
