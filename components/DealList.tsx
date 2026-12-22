"use client";

import { useMemo } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AlertTriangle, ChevronDown, Star } from "lucide-react";
import { parseAssumptions, type Assumptions } from "@/lib/assumptions";
import type { Property } from "@/lib/metrics";
import { rank, type Group, type Ranked } from "@/lib/rank";
import { assumptionSummary, GROUP_LABEL, parseView, viewQuery, type View } from "@/lib/view";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DealCard, headline } from "@/components/DealCard";
import { AssumptionsSheet } from "@/components/AssumptionsSheet";
import { ShortlistButton } from "@/components/ShortlistButton";
import { cn } from "@/lib/utils";

const SECTIONS: Group[] = ["pass", "check", "loses", "pending"];

export function DealList({ properties, shortlistIds }: { properties: Property[]; shortlistIds: string[] }) {
  const pathname = usePathname();
  const sp = useSearchParams();
  const a = useMemo(() => parseAssumptions(sp), [sp]);
  const v = useMemo(() => parseView(sp), [sp]);
  const ranked = useMemo(() => rank(properties, v.s, a, v.sort), [properties, v, a]);
  const query = viewQuery(a, v);

  const go = (next: { a?: Assumptions; v?: View }) => {
    const q = viewQuery(next.a ?? a, next.v ?? v);
    // Native history keeps this client-only: no server round trip, the ranking re-runs in the browser.
    window.history.replaceState(null, "", q ? `${pathname}?${q}` : pathname);
  };

  const top = ranked.filter((r) => r.group === "top");

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Deal Finder</h1>
          <p className="text-sm text-muted-foreground">This week&apos;s listings, ranked. Every number is explained.</p>
        </div>
        <Link
          href={query ? `/shortlist?${query}` : "/shortlist"}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium hover:bg-muted"
        >
          <Star aria-hidden className={cn("size-4", shortlistIds.length > 0 && "fill-amber-400 text-amber-500")} />
          Shortlist <span className="tabular-nums">({shortlistIds.length})</span>
        </Link>
      </header>

      <Tabs value={v.s} onValueChange={(s) => go({ v: { ...v, s: s as View["s"] } })}>
        <TabsList className="grid h-11 w-full grid-cols-2">
          <TabsTrigger value="flip" className="text-base">
            Flip
          </TabsTrigger>
          <TabsTrigger value="rent" className="text-base">
            Rental
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <div className="flex items-center gap-2">
          <AssumptionsSheet value={a} onCommit={(next) => go({ a: next })} />
          <p className="text-muted-foreground tabular-nums">{assumptionSummary(a)}</p>
        </div>
        {v.s === "flip" && (
          <div role="group" aria-label="Sort flips by" className="inline-flex rounded-lg border p-0.5">
            {(["profit", "roi"] as const).map((sort) => (
              <button
                key={sort}
                type="button"
                aria-pressed={v.sort === sort}
                onClick={() => go({ v: { ...v, sort } })}
                className={cn(
                  "min-h-9 rounded-md px-3 font-medium",
                  v.sort === sort ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {sort === "profit" ? "Profit" : "ROI"}
              </button>
            ))}
          </div>
        )}
      </div>

      <section aria-labelledby="top-picks" className="space-y-3">
        <h2 id="top-picks" className="text-lg font-semibold">
          Your top {top.length} {v.s === "flip" ? "flips" : "rentals"}
        </h2>
        {top.length === 0 && <p className="text-muted-foreground">No listing passes every check with these assumptions.</p>}
        {top.map((r) => (
          <DealCard key={r.property.id} r={r} strategy={v.s} query={query}>
            <ShortlistButton propertyId={r.property.id} initial={shortlistIds.includes(r.property.id)} />
          </DealCard>
        ))}
      </section>

      {SECTIONS.map((g) => {
        const rows = ranked.filter((r) => r.group === g);
        if (!rows.length) return null;
        return <Section key={g} group={g} rows={rows} strategy={v.s} query={query} />;
      })}
    </div>
  );
}

function Section({ group, rows, strategy, query }: { group: Group; rows: Ranked[]; strategy: View["s"]; query: string }) {
  return (
    <Collapsible className={cn("rounded-xl border", group === "pending" && "opacity-60")}>
      <CollapsibleTrigger className="group flex min-h-12 w-full items-center justify-between gap-2 px-4 text-left font-medium">
        <span className="flex items-center gap-2">
          {group === "check" && <AlertTriangle aria-hidden className="size-4 text-amber-600" />}
          {GROUP_LABEL[group]}
          <span className="rounded-full bg-muted px-2 text-xs tabular-nums text-muted-foreground">{rows.length}</span>
        </span>
        <ChevronDown aria-hidden className="size-4 transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="divide-y border-t">
          {rows.map((r) => (
            <li key={r.property.id}>
              <Link
                href={`/p/${r.property.id}${query ? `?${query}` : ""}`}
                className="block px-4 py-3 hover:bg-muted/50"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">
                    {r.position && <span className="mr-1 tabular-nums text-muted-foreground">#{r.position}</span>}
                    {r.property.address}
                    <span className="text-muted-foreground">, {r.property.city}</span>
                  </span>
                  {(group === "pass" || group === "loses") && (
                    <span className="shrink-0 text-sm tabular-nums">{headline(r, strategy)}</span>
                  )}
                </div>
                <p className={cn("mt-0.5 text-sm", group === "check" ? "text-amber-800" : "text-muted-foreground")}>
                  {r.reason}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
