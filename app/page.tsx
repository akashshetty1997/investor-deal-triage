import { Suspense } from "react";
import { cookies } from "next/headers";
import { getProperties, getShortlist } from "@/lib/db";
import { isUuid, VID_COOKIE } from "@/lib/visitor";
import { DealList } from "@/components/DealList";

async function Listings() {
  // Reading the cookie makes this request-time; listings and the shortlist come from Postgres.
  const vid = (await cookies()).get(VID_COOKIE)?.value;
  const [properties, shortlistIds] = await Promise.all([getProperties(), getShortlist(isUuid(vid) ? vid : null)]);
  return <DealList properties={properties} shortlistIds={shortlistIds} />;
}

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 lg:max-w-6xl pb-16 pt-6">
      <Suspense
        fallback={
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Deal Finder</h1>
            <p className="mt-4 text-muted-foreground">Loading listings…</p>
          </div>
        }
      >
        <Listings />
      </Suspense>
    </main>
  );
}
