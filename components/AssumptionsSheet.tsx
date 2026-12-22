"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { DEFAULTS, FIXED, RANGES, snap, STEPS, type Assumptions } from "@/lib/assumptions";
import { money, pct } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";

const FIELDS: { k: keyof Assumptions; label: string; fmt: (v: number) => string }[] = [
  { k: "rate", label: "Mortgage rate", fmt: (v) => `${v}%` },
  { k: "down", label: "Down payment", fmt: (v) => `${v}%` },
  { k: "rep", label: "Repair estimates", fmt: (v) => (v > 0 ? `+${v}%` : v < 0 ? `−${-v}%` : "as listed") },
  { k: "arv", label: "After-repair values", fmt: (v) => (v > 0 ? `+${v}%` : v < 0 ? `−${-v}%` : "as listed") },
  { k: "sell", label: "Selling costs", fmt: (v) => `${v}% of ARV` },
  { k: "hold", label: "Flip hold time", fmt: (v) => `${v} mo` },
];

export function AssumptionsSheet({ value, onCommit }: { value: Assumptions; onCommit: (a: Assumptions) => void }) {
  const [draft, setDraft] = useState(value);
  const taxes = Object.entries(FIXED.taxRates)
    .map(([st, r]) => `${st} ${pct(r, 1)}`)
    .join(", ");

  return (
    <Sheet onOpenChange={(open) => open && setDraft(value)}>
      <SheetTrigger asChild>
        <Button variant="outline" className="min-h-11 gap-2">
          <SlidersHorizontal aria-hidden className="size-4" />
          Adjust
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>Assumptions</SheetTitle>
          <SheetDescription>Every ranking and number updates as you change these.</SheetDescription>
        </SheetHeader>

        <div className="space-y-6 px-4">
          {FIELDS.map(({ k, label, fmt }) => (
            <div key={k} className="space-y-3">
              <div className="flex items-baseline justify-between">
                <label id={`lbl-${k}`} className="font-medium">
                  {label}
                </label>
                <span className="tabular-nums text-muted-foreground">{fmt(draft[k])}</span>
              </div>
              <Slider
                aria-labelledby={`lbl-${k}`}
                aria-valuetext={fmt(draft[k])}
                min={RANGES[k][0]}
                max={RANGES[k][1]}
                step={STEPS[k]}
                value={[draft[k]]}
                onValueChange={([v]) => setDraft((d) => ({ ...d, [k]: snap(k, v) }))}
                onValueCommit={([v]) => onCommit({ ...draft, [k]: snap(k, v) })}
              />
            </div>
          ))}

          <Button
            variant="ghost"
            className="min-h-11"
            onClick={() => {
              setDraft(DEFAULTS);
              onCommit(DEFAULTS);
            }}
          >
            Reset to defaults
          </Button>

          <section className="space-y-2 border-t pt-4 pb-6 text-sm text-muted-foreground">
            <h3 className="font-medium text-foreground">Fixed assumptions</h3>
            <ul className="list-disc space-y-1 pl-5">
              <li>Buy closing costs {pct(FIXED.buyClosingPct)} of price</li>
              <li>Insurance {pct(FIXED.insurancePct, 1)} of price per year</li>
              <li>Utilities while flipping {money(FIXED.utilitiesMo)}/mo</li>
              <li>
                Rental: vacancy {pct(FIXED.vacancy)}, management {pct(FIXED.mgmt)}, maintenance + capex{" "}
                {pct(FIXED.maintCapex)} of gross rent; {FIXED.years}-year fixed mortgage
              </li>
              <li>Property tax: {taxes}; other states {pct(FIXED.defaultTaxRate, 1)}</li>
              <li>Flips are bought all cash. Stress test: repairs +20%, ARV −10%.</li>
            </ul>
            <p>
              Tax and insurance rates are rough estimates. HOA dues are not in the data (assumed $0). Duplex rent is
              the total for both units.
            </p>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
