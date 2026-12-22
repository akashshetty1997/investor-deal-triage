import { Suspense } from "react";
import { connection } from "next/server";
import { getProperties } from "@/lib/db";

async function ListingCount() {
  await connection(); // listings come from Postgres at request time, never baked in at build
  const properties = await getProperties();
  return <p className="mt-2 text-zinc-600">{properties.length} listings</p>;
}

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Deal Finder</h1>
      <Suspense fallback={<p className="mt-2 text-zinc-400">Loading listings…</p>}>
        <ListingCount />
      </Suspense>
    </main>
  );
}
