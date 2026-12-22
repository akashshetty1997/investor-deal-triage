"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Star } from "lucide-react";
import { toggleShortlist } from "@/app/actions";
import { cn } from "@/lib/utils";

export function ShortlistButton({ propertyId, initial, label = false }: { propertyId: string; initial: boolean; label?: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [optimistic, setOptimistic] = useOptimistic(saved);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  const toggle = () =>
    start(async () => {
      const next = !optimistic;
      setFailed(false);
      setOptimistic(next);
      const res = await toggleShortlist(propertyId, next);
      if (res.ok) setSaved(next);
      else setFailed(true); // optimistic value reverts to `saved` when the transition ends
    });

  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={optimistic}
        aria-label={optimistic ? "Remove from shortlist" : "Add to shortlist"}
        className={cn(
          "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors",
          optimistic ? "border-amber-300 bg-amber-50 text-amber-900" : "hover:bg-muted",
        )}
      >
        <Star aria-hidden className={cn("size-5", optimistic && "fill-amber-400 text-amber-500")} />
        {label && (optimistic ? "Shortlisted" : "Shortlist")}
      </button>
      {failed && (
        <span role="alert" className="mt-1 text-xs text-rose-700">
          Couldn&apos;t save. Try again.
        </span>
      )}
    </span>
  );
}
