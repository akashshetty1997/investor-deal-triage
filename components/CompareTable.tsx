import Link from "next/link";
import type { CompareRow } from "@/lib/compare";
import { ShortlistButton } from "@/components/ShortlistButton";
import { cn } from "@/lib/utils";

// Transposed compare: metrics as rows, one column per listing. The label column stays put while
// listings scroll sideways, so nothing gets squeezed on a phone.
export function CompareTable({ rows, ids, query }: { rows: CompareRow[]; ids: string[]; query: string }) {
  const [head, ...body] = rows;
  const sticky = "sticky left-0 z-10 bg-background";
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Shortlisted listings compared side by side</caption>
        <thead>
          <tr className="border-b">
            <th scope="col" className={cn(sticky, "w-32 min-w-32 p-3 text-left font-medium text-muted-foreground")}>
              {head.label}
            </th>
            {head.cells.map((c, i) => (
              <th key={ids[i]} scope="col" className="min-w-[9rem] p-3 text-left align-top font-semibold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {body.map((row) => (
            <tr key={row.label}>
              <th scope="row" className={cn(sticky, "p-3 text-left font-medium text-muted-foreground")}>
                {row.label}
              </th>
              {row.cells.map((c, i) => (
                <td key={ids[i]} className={cn("p-3 align-top tabular-nums", row.best === i && "font-semibold text-emerald-800")}>
                  {c}
                  {row.best === i && <span className="sr-only"> (best)</span>}
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="row" className={cn(sticky, "p-3 text-left font-medium text-muted-foreground")}>
              Actions
            </th>
            {ids.map((id, i) => (
              <td key={id} className="p-3 align-top">
                <div className="flex flex-col items-start gap-1">
                  <Link
                    href={`/p/${id}${query ? `?${query}` : ""}`}
                    className="inline-flex min-h-11 items-center font-medium text-primary hover:underline"
                  >
                    Details →
                  </Link>
                  <ShortlistButton propertyId={id} name={head.cells[i]} initial label />
                </div>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
