"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AlertTriangle, ChevronDown, Star } from "lucide-react";
import { parseAssumptions, type Assumptions } from "@/lib/assumptions";
import type { Property } from "@/lib/metrics";
import { rank, thinMargin, type Group, type Ranked } from "@/lib/rank";
import { assumptionSummary, GROUP_LABEL, parseView, summaryStrip, viewQuery, type View } from "@/lib/view";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DealCard, headline } from "@/components/DealCard";
import { AssumptionsSheet } from "@/components/AssumptionsSheet";
import { AssumptionsPanel } from "@/components/AssumptionsPanel";
import { ShortlistButton } from "@/components/ShortlistButton";
import { cn } from "@/lib/utils";

const SECTIONS: Group[] = ["pass", "stress", "check", "loses", "pending"];

export function DealList({ properties, shortlistIds }: { properties: Property[]; shortlistIds: string[] }) {
  const pathname = usePathname();
  const sp = useSearchParams();
  const spKey = sp.toString();
  const parsed = useMemo(() => parseAssumptions(sp), [sp]);
  // While a slider moves, rank from its live value; the URL catches up on release. A drag value is only
  // trusted for the URL it started from, so any navigation drops it.
  const [drag, setDrag] = useState<{ a: Assumptions; base: string } | null>(null);
  const a = drag && drag.base === spKey ? drag.a : parsed;
  const v = useMemo(() => parseView(sp), [sp]);
  const ranked = useMemo(() => rank(properties, v.s, a, v.sort), [properties, v, a]);
  const query = viewQuery(a, v);

  const go = (next: { a?: Assumptions; v?: View }) => {
    const q = viewQuery(next.a ?? a, next.v ?? v);
    // Native history keeps this client-only: no server round trip, the ranking re-runs in the browser.
    window.history.replaceState(null, "", q ? `${pathname}?${q}` : pathname);
  };

  const top = ranked.filter((r) => r.group === "top");
  const onChange = (next: Assumptions) => setDrag({ a: next, base: spKey });
  const onCommit = (next: Assumptions) => go({ a: next });

  // Collapsed groups are controlled so a tap on the summary strip can open one and scroll to it.
  const [open, setOpen] = useState<Group[]>([]);
  const toggleGroup = (g: Group, on: boolean) => setOpen((o) => (on ? [...new Set([...o, g])] : o.filter((x) => x !== g)));
  const jumpTo = (g: Group) => {
    toggleGroup(g, true);
    // Passing deals start at the top picks; the rest live in their own group.
    const target = g === "pass" ? "top-picks" : `group-${g}`;
    requestAnimationFrame(() => {
      const el = document.getElementById(target);
      const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      el?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
      el?.querySelector<HTMLElement>("h2, button")?.focus({ preventScroll: true });
    });
  };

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

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
        <div className="min-w-0 space-y-5">
          <Tabs value={v.s} onValueChange={(s) => go({ v: { ...v, s: s as View["s"] } })}>
            <TabsList className="grid w-full grid-cols-2 group-data-horizontal/tabs:h-auto">
              <TabsTrigger value="flip" className="min-h-11 text-base">
                Flip
              </TabsTrigger>
              <TabsTrigger value="rent" className="min-h-11 text-base">
                Rental
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-2">
              <AssumptionsSheet strategy={v.s} value={a} onChange={onChange} onCommit={onCommit} preview={<TopPreview top={top} strategy={v.s} />} />
              <p className="text-muted-foreground tabular-nums">{assumptionSummary(a, v.s)}</p>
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
                      "min-h-11 rounded-md px-3 font-medium",
                      v.sort === sort ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {sort === "profit" ? "Profit" : "ROI"}
                  </button>
                ))}
              </div>
            )}
          </div>

          <ul aria-label="This week at a glance" className="flex flex-wrap items-center gap-x-1 gap-y-0 text-sm">
            {summaryStrip(ranked, properties.length).map((it) => (
              <li key={it.key} className="whitespace-nowrap">
                {it.group ? (
                  <button
                    type="button"
                    onClick={() => jumpTo(it.group!)}
                    className="min-h-11 rounded-md px-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <span className="font-semibold tabular-nums text-foreground">{it.count}</span> {it.label}
                  </button>
                ) : (
                  <span className="inline-flex min-h-11 items-center px-2 text-muted-foreground">
                    <span className="mr-1 font-semibold tabular-nums text-foreground">{it.count}</span> {it.label}
                  </span>
                )}
              </li>
            ))}
          </ul>

          <section id="top-picks" aria-labelledby="top-picks-h" className="scroll-mt-4 space-y-3">
            <h2 id="top-picks-h" tabIndex={-1} className="text-lg font-semibold outline-none">
              Your top {top.length} {v.s === "flip" ? "flips" : "rentals"}
            </h2>
            {top.length === 0 && <p className="text-muted-foreground">No listing passes every check with these assumptions.</p>}
            {top.map((r) => (
              <DealCard key={r.property.id} r={r} strategy={v.s} query={query}>
                <ShortlistButton propertyId={r.property.id} name={r.property.address} initial={shortlistIds.includes(r.property.id)} />
              </DealCard>
            ))}
          </section>

          {SECTIONS.map((g) => {
            const rows = ranked.filter((r) => r.group === g);
            if (!rows.length) return null;
            return (
              <Section
                key={g}
                group={g}
                rows={rows}
                strategy={v.s}
                query={query}
                open={open.includes(g)}
                onOpenChange={(on) => toggleGroup(g, on)}
              />
            );
          })}
        </div>

        <aside
          aria-labelledby="assumptions-panel"
          className="sticky top-6 hidden max-h-[calc(100dvh-3rem)] overflow-y-auto rounded-xl border bg-card p-4 lg:block"
        >
          <h2 id="assumptions-panel" className="font-semibold">
            Assumptions
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">Drag a slider and the list re-ranks as you go.</p>
          <AssumptionsPanel strategy={v.s} value={a} onChange={onChange} onCommit={onCommit} />
        </aside>
      </div>
    </div>
  );
}

// Compact live top 3 for the phone sheet, so a slider's effect is visible without closing it.
function TopPreview({ top, strategy }: { top: Ranked[]; strategy: View["s"] }) {
  if (!top.length) return <p className="text-sm text-muted-foreground">No listing passes with these assumptions.</p>;
  return (
    <ol aria-label="Current top picks" aria-live="polite" className="space-y-0.5 text-sm">
      {top.map((r) => (
        <li key={r.property.id} className="flex items-baseline justify-between gap-3">
          <span className="truncate">
            <span className="mr-1 font-semibold tabular-nums">#{r.position}</span>
            {r.property.address}
          </span>
          <span className="shrink-0 tabular-nums text-muted-foreground">{headline(r, strategy)}</span>
        </li>
      ))}
    </ol>
  );
}

function Section({
  group,
  rows,
  strategy,
  query,
  open,
  onOpenChange,
}: {
  group: Group;
  rows: Ranked[];
  strategy: View["s"];
  query: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    // Pending is greyed with muted text (4.7:1, passes WCAG AA), not opacity.
    <Collapsible
      id={`group-${group}`}
      open={open}
      onOpenChange={onOpenChange}
      className={cn("scroll-mt-4 rounded-xl border", group === "pending" && "border-dashed text-muted-foreground")}
    >
      <CollapsibleTrigger className="group flex min-h-12 w-full items-center justify-between gap-2 px-4 text-left font-medium">
        <span className="flex items-center gap-2">
          {group === "check" && <AlertTriangle aria-hidden className="size-4 text-amber-600" />}
          {GROUP_LABEL[group]}
          <span className="rounded-full bg-muted px-2 text-xs tabular-nums text-foreground">{rows.length}</span>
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
                  {(group === "pass" || group === "stress" || group === "loses") && (
                    <span className="shrink-0 text-sm tabular-nums">{headline(r, strategy)}</span>
                  )}
                </div>
                {strategy === "rent" && group === "pass" && thinMargin(r.rental) && (
                  <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900">
                    Thin margin
                  </span>
                )}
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
