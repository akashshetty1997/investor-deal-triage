import Link from "next/link";
import { Check, X } from "lucide-react";
import { money, moneyShort, pct } from "@/lib/format";
import { thinMargin, type Ranked, type Strategy } from "@/lib/rank";
import { maoBadge } from "@/lib/view";
import { cn } from "@/lib/utils";

// Pass/fail chip: always icon + text, never color alone.
export function Check2({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  const Icon = ok ? Check : X;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
        ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800",
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {children}
    </span>
  );
}

export function headline(r: Ranked, s: Strategy): string {
  if (s === "flip") return r.flip ? `${moneyShort(r.flip.netProfit)} profit · ${pct(r.flip.roi)} ROI` : "—";
  return r.rental ? `${money(r.rental.cashFlow / 12)}/mo · ${pct(r.rental.coc)} CoC` : "—";
}

export function facts(r: Ranked): string {
  const p = r.property;
  return [p.property_type, p.beds && `${p.beds} bd`, p.baths && `${p.baths} ba`, p.sqft && `${p.sqft.toLocaleString("en-US")} sq ft`]
    .filter(Boolean)
    .join(" · ");
}

export function DealCard({
  r,
  strategy,
  query,
  children,
}: {
  r: Ranked;
  strategy: Strategy;
  query: string;
  children?: React.ReactNode;
}) {
  const p = r.property;
  const href = `/p/${p.id}${query ? `?${query}` : ""}`;
  return (
    <article className="rounded-xl border bg-card p-4 shadow-xs">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground tabular-nums">
          {r.position}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-tight">
            <Link href={href} className="hover:underline">
              {p.address}
            </Link>
          </h3>
          <p className="text-sm text-muted-foreground">
            {p.city}, {p.state} · {facts(r)}
          </p>
        </div>
        {children}
      </div>

      <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums">{headline(r, strategy)}</p>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {strategy === "flip" && r.flip && (
          <>
            <Check2 ok={maoBadge(r.flip).ok}>{maoBadge(r.flip).text}</Check2>
            <Check2 ok={r.flip.stressProfit >= 0}>Stress test</Check2>
          </>
        )}
        {strategy === "rent" && r.rental && (
          <>
            <Check2 ok={r.rental.cashFlow >= 0}>{r.rental.cashFlow >= 0 ? "Positive cash flow" : "Negative cash flow"}</Check2>
            <Check2 ok={!thinMargin(r.rental)}>
              {r.rental.dscr === null
                ? "No mortgage"
                : thinMargin(r.rental)
                  ? `DSCR ${r.rental.dscr.toFixed(2)}× · thin margin`
                  : `DSCR ${r.rental.dscr.toFixed(1)}×`}
            </Check2>
          </>
        )}
      </div>

      <p className="mt-3 text-sm">
        <span className="font-medium">Why: </span>
        {r.reason}
      </p>

      <Link
        href={href}
        className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        See the numbers →
      </Link>
    </article>
  );
}
