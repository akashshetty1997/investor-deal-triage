"use client";

import { SlidersHorizontal } from "lucide-react";
import type { Assumptions } from "@/lib/assumptions";
import type { Strategy } from "@/lib/rank";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { AssumptionsPanel } from "@/components/AssumptionsPanel";

// Phones and tablets: a short bottom sheet. The live top 3 stays pinned above the sliders,
// so the ranking change is visible while dragging.
export function AssumptionsSheet({
  strategy,
  value,
  onChange,
  onCommit,
  preview,
}: {
  strategy: Strategy;
  value: Assumptions;
  onChange: (a: Assumptions) => void;
  onCommit: (a: Assumptions) => void;
  preview: React.ReactNode;
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" className="min-h-11 gap-2 lg:hidden">
          <SlidersHorizontal aria-hidden className="size-4" />
          Adjust
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-h-[75dvh] w-full max-w-2xl gap-0 rounded-t-2xl">
        <SheetHeader className="pb-2">
          <SheetTitle>Assumptions</SheetTitle>
          <SheetDescription className="sr-only">Rankings update as you drag.</SheetDescription>
        </SheetHeader>
        <div className="shrink-0 border-y bg-muted/40 px-4 py-2">{preview}</div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-6">
          <AssumptionsPanel strategy={strategy} value={value} onChange={onChange} onCommit={onCommit} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
