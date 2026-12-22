// Placeholder with the same shape as the ranked list, so the page doesn't jump when data streams in.
const Bar = ({ className }: { className: string }) => <div className={`rounded-md bg-muted motion-safe:animate-pulse ${className}`} />;

export function ListSkeleton() {
  return (
    <div aria-busy="true" className="space-y-5">
      <p className="sr-only" role="status">
        Loading listings…
      </p>
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Deal Finder</h1>
          <p className="text-sm text-muted-foreground">This week&apos;s listings, ranked. Every number is explained.</p>
        </div>
        <Bar className="h-11 w-32 rounded-full" />
      </header>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
        <div aria-hidden className="min-w-0 space-y-5">
          <Bar className="h-12 w-full rounded-lg" />
          <Bar className="h-5 w-56" />
          <Bar className="h-5 w-full max-w-md" />
          <Bar className="h-7 w-44" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-3 rounded-xl border bg-card p-4">
              <div className="flex items-start gap-3">
                <Bar className="size-8 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Bar className="h-4 w-40" />
                  <Bar className="h-3 w-56" />
                </div>
                <Bar className="size-11 rounded-full" />
              </div>
              <Bar className="h-8 w-52" />
              <div className="flex gap-1.5">
                <Bar className="h-5 w-28 rounded-full" />
                <Bar className="h-5 w-24 rounded-full" />
              </div>
              <Bar className="h-4 w-full" />
              <Bar className="h-4 w-28" />
            </div>
          ))}
        </div>
        <div aria-hidden className="hidden space-y-5 rounded-xl border bg-card p-4 lg:block">
          <Bar className="h-5 w-28" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Bar key={i} className="h-8 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
