import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowLeft } from "lucide-react";
import { parseAssumptions } from "@/lib/assumptions";
import { compareRows, type Pair } from "@/lib/compare";
import { getProperties, getShortlist } from "@/lib/db";
import { rank } from "@/lib/rank";
import { isUuid, VID_COOKIE } from "@/lib/visitor";
import { assumptionSummary, parseView, viewQuery } from "@/lib/view";
import { CompareTable } from "@/components/CompareTable";

async function Shortlist({ searchParams }: PageProps<"/shortlist">) {
  const sp = await searchParams;
  const a = parseAssumptions(sp);
  const v = parseView(sp);
  const query = viewQuery(a, v);
  const vid = (await cookies()).get(VID_COOKIE)?.value;
  const [all, ids] = await Promise.all([getProperties(), getShortlist(isUuid(vid) ? vid : null)]);
  const flips = new Map(rank(all, "flip", a, v.sort).map((x) => [x.property.id, x]));
  const rents = new Map(rank(all, "rent", a).map((x) => [x.property.id, x]));
  const pairs: Pair[] = ids.filter((id) => flips.has(id)).map((id) => ({ flip: flips.get(id)!, rent: rents.get(id)! }));
  const home = query ? `/?${query}` : "/";

  return (
    <>
      <Link href={home} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary hover:underline">
        <ArrowLeft aria-hidden className="size-4" /> All listings
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">
        Your shortlist <span className="tabular-nums text-muted-foreground">({pairs.length})</span>
      </h1>
      {pairs.length === 0 ? (
        <div className="mt-6 rounded-xl border p-6 text-center">
          <p className="font-medium">No deals shortlisted yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Tap the star on a deal to add it here and compare.</p>
          <Link href={home} className="mt-4 inline-flex min-h-11 items-center font-medium text-primary hover:underline">
            Browse this week&apos;s listings
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            Using {assumptionSummary(a)}.{" "}
            <Link href={home} className="font-medium text-primary hover:underline">
              Change on the list
            </Link>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Bold green marks the best value in each row. Scroll sideways for more.</p>
          <div className="mt-4">
            <CompareTable rows={compareRows(pairs)} ids={pairs.map((x) => x.flip.property.id)} query={query} />
          </div>
        </>
      )}
    </>
  );
}

export default function ShortlistPage(props: PageProps<"/shortlist">) {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-16 pt-4">
      <Suspense fallback={<p className="text-muted-foreground">Loading your shortlist…</p>}>
        <Shortlist {...props} />
      </Suspense>
    </main>
  );
}
