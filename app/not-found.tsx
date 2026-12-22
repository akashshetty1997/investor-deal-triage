import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-xl font-semibold">Listing not found</h1>
      <p className="mt-2 text-muted-foreground">It may have been removed, or the link is wrong.</p>
      <Link href="/" className="mt-4 inline-flex min-h-11 items-center font-medium text-primary hover:underline">
        Back to all listings
      </Link>
    </main>
  );
}
