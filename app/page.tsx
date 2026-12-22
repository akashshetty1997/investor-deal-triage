import { Suspense } from "react";
import { connection } from "next/server";
import { getProperties } from "@/lib/db";
import { DealList } from "@/components/DealList";

async function Listings() {
  await connection(); // listings come from Postgres at request time, never baked in at build
  const properties = await getProperties();
  return <DealList properties={properties} />;
}

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-16 pt-6">
      <header className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">Deal Finder</h1>
        <p className="text-sm text-muted-foreground">This week&apos;s listings, ranked. Every number is explained.</p>
      </header>
      <Suspense fallback={<p className="text-muted-foreground">Loading listings…</p>}>
        <Listings />
      </Suspense>
    </main>
  );
}
