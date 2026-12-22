"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Star } from "lucide-react";
import { toggleShortlist } from "@/app/actions";
import { useToast } from "@/components/Toaster";
import { shortlistToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export function ShortlistButton({
  propertyId,
  name,
  initial,
  label = false,
}: {
  propertyId: string;
  name: string;
  initial: boolean;
  label?: boolean;
}) {
  const toast = useToast();
  // `initial` is the server's truth; the action revalidates, so it refreshes even on pages kept alive by Activity.
  const [optimistic, setOptimistic] = useOptimistic(initial);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  const toggle = () =>
    start(async () => {
      const next = !optimistic;
      setFailed(false);
      setOptimistic(next);
      const res = await toggleShortlist(propertyId, next);
      if (res.ok) toast(shortlistToast(propertyId, name, next));
      else setFailed(true); // optimistic value reverts to `initial` when the transition ends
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
