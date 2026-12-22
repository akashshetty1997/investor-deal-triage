import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { parseAssumptions } from "@/lib/assumptions";
import { flipLines, rentalLines, type Line } from "@/lib/breakdown";
import { cookies } from "next/headers";
import { getProperties, getShortlist } from "@/lib/db";
import { isUuid, VID_COOKIE } from "@/lib/visitor";
import { ShortlistButton } from "@/components/ShortlistButton";
import { rank, type Ranked, type Strategy } from "@/lib/rank";
import { GROUP_LABEL, parseView, viewQuery } from "@/lib/view";
import { facts, headline } from "@/components/DealCard";
import { cn } from "@/lib/utils";

const TONE: Record<Ranked["group"], string> = {
  top: "border-emerald-200 bg-emerald-50 text-emerald-900",
  pass: "border-emerald-200 bg-emerald-50 text-emerald-900",
  stress: "border-amber-200 bg-amber-50 text-amber-900",
  check: "border-amber-200 bg-amber-50 text-amber-900",
  loses: "border-rose-200 bg-rose-50 text-rose-900",
  pending: "border-zinc-200 bg-zinc-50 text-zinc-700",
};

function verdict(r: Ranked, s: Strategy) {
  const label = r.group === "top" ? `#${r.position} ${s === "flip" ? "flip" : "rental"} this week` : GROUP_LABEL[r.group];
  return { label, tone: TONE[r.group] };
}

function Lines({ lines }: { lines: Line[] }) {
  return (
    <dl className="divide-y">
      {lines.map((l) => (
        <div key={l.label} className="flex items-baseline justify-between gap-4 py-2.5">
          <dt className="min-w-0">
            <span className={cn("block", l.strong && "font-semibold")}>{l.label}</span>
            <span className="block text-xs text-muted-foreground tabular-nums">{l.detail}</span>
          </dt>
          <dd className={cn("shrink-0 text-right tabular-nums", l.strong && "font-semibold")}>{l.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function StrategySection({ title, r, s, lines }: { title: string; r: Ranked; s: Strategy; lines: Line[] | null }) {
  const v = verdict(r, s);
  return (
    <section className="rounded-xl border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <span className={cn("rounded-full border px-2 py-0.5 text-xs font-medium", v.tone)}>{v.label}</span>
      </div>
      <p className="mt-1 text-xl font-semibold tabular-nums">{headline(r, s)}</p>
      <p className="mt-1 text-sm text-muted-foreground">{r.reason}</p>
      {lines ? <Lines lines={lines} /> : <p className="mt-3 text-sm">Can&apos;t compute this strategy: {r.reason}.</p>}
    </section>
  );
}

async function Deal({ params, searchParams }: PageProps<"/p/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const a = parseAssumptions(sp);
  const v = parseView(sp);
  const vid = (await cookies()).get(VID_COOKIE)?.value;
  const [all, shortlistIds] = await Promise.all([getProperties(), getShortlist(isUuid(vid) ? vid : null)]);
  const f = rank(all, "flip", a, v.sort).find((x) => x.property.id === id);
  const r = rank(all, "rent", a).find((x) => x.property.id === id);
  if (!f || !r) notFound();

  const p = f.property;
  const active = v.s === "flip" ? f : r;
  const top = verdict(active, v.s);
  const query = viewQuery(a, v);
  const flags = [...new Map([...f.flags, ...r.flags].map((x) => [x.text, x])).values()];
  const sections = [
    <StrategySection key="flip" title="Flip" r={f} s="flip" lines={f.flip && flipLines(p, f.flip, a)} />,
    <StrategySection key="rent" title="Rental" r={r} s="rent" lines={r.rental && rentalLines(p, r.rental, a)} />,
  ];

  return (
    <>
      <Link
        href={query ? `/?${query}` : "/"}
        className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft aria-hidden className="size-4" /> All listings
      </Link>

      <header className="mt-2 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{p.address}</h1>
          <p className="text-muted-foreground">
            {p.city}, {p.state} {p.zip} · {facts(f)}
          </p>
        </div>
        <ShortlistButton propertyId={p.id} name={p.address} initial={shortlistIds.includes(p.id)} label />
      </header>

      <div className={cn("mt-4 rounded-xl border p-4", top.tone)}>
        <p className="text-sm font-semibold">{top.label}</p>
        <p className="mt-1">{active.reason}</p>
      </div>

      {flags.length > 0 && (
        <ul className="mt-3 space-y-1.5" aria-label="Data checks">
          {flags.map((x) => (
            <li key={x.text} className="flex items-start gap-2 text-sm text-amber-900">
              <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <span>
                {x.text}
                {x.kind === "arv" && " (flip only)"}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 grid gap-4 md:grid-cols-2">{v.s === "flip" ? sections : sections.reverse()}</div>

      <section className="mt-5 rounded-xl border p-4 text-sm">
        <h2 className="font-semibold">Listing facts</h2>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
          <dt className="text-muted-foreground">Days listed</dt>
          <dd className="tabular-nums">
            {p.days_listed ?? "—"}
            {(p.days_listed ?? 0) >= 60 && <span className="text-muted-foreground"> · room to negotiate</span>}
          </dd>
          <dt className="text-muted-foreground">Status</dt>
          <dd>{p.status}</dd>
          <dt className="text-muted-foreground">Year built</dt>
          <dd className="tabular-nums">{p.year_built ?? "—"}</dd>
          <dt className="text-muted-foreground">Lot</dt>
          <dd className="tabular-nums">{p.lot_sqft ? `${p.lot_sqft.toLocaleString("en-US")} sq ft` : "—"}</dd>
          <dt className="text-muted-foreground">Source</dt>
          <dd>{p.source ?? "—"}</dd>
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">
          ARV, repairs and rent are estimates from the listing, not facts. Change the assumptions on the list page to
          see how the deal holds up.
        </p>
      </section>
    </>
  );
}

export default function DealPage(props: PageProps<"/p/[id]">) {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-16 pt-4">
      <Suspense fallback={<p className="text-muted-foreground">Loading deal…</p>}>
        <Deal {...props} />
      </Suspense>
    </main>
  );
}
