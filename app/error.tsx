"use client";

import { useEffect } from "react";

// Shown when the database can't be reached. Never falls back to empty or fake data.
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-xl font-semibold">Couldn&apos;t load listings. Try again.</h1>
      <button
        onClick={() => retry()}
        className="mt-4 min-h-11 rounded-md border border-zinc-300 px-4 font-medium hover:bg-zinc-50"
      >
        Try again
      </button>
    </main>
  );
}
