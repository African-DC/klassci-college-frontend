import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { delayLabel, type AgingRow } from "@/lib/contracts/receivables"
import { formatFcfa } from "@/lib/utils/money"

function Student({ row }: { row: AgingRow }) {
  return (
    <div className="min-w-0">
      <Link
        href={`/admin/enrollments/${row.enrollment_id}`}
        className="flex min-h-11 items-center font-semibold hover:text-primary lg:min-h-0"
      >
        <span className="truncate">{row.student_name}</span>
      </Link>
      <p className="truncate text-xs text-muted-foreground">
        {row.class_name} · {row.matricule || "Sans matricule"}
      </p>
    </div>
  )
}

function Delay({ row }: { row: AgingRow }) {
  return <Badge variant={row.overdue > 0 ? "destructive" : "secondary"} className="shrink-0">{delayLabel(row)}</Badge>
}

/** Tableau au bureau ; au téléphone, une carte avec les seules tranches non vides. */
export function AgingRows({ rows, labels }: { rows: AgingRow[]; labels: string[] }) {
  const headers = [...labels, "Total échu", "Non échu", "Sans échéance", "Reste à payer"]
  const amounts = (row: AgingRow) => [...row.buckets, row.overdue, row.not_due, row.unscheduled, row.remaining]

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2.5 text-left font-semibold">Élève</th>
              <th scope="col" className="px-3 py-2.5 text-left font-semibold">Retard</th>
              {headers.map((label) => (
                <th scope="col" key={label} className="px-3 py-2.5 text-right font-semibold">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => (
              <tr key={row.enrollment_id} data-testid="creance-ligne" className="hover:bg-muted/35">
                <td className="max-w-56 px-3 py-2.5"><Student row={row} /></td>
                <td className="px-3 py-2.5"><Delay row={row} /></td>
                {amounts(row).map((value, i) => (
                  <td
                    key={headers[i]}
                    className={`whitespace-nowrap px-3 py-2.5 text-right tabular-nums ${
                      value === 0 ? "text-muted-foreground" : i === labels.length ? "font-semibold text-destructive" : ""
                    }`}
                  >
                    {value === 0 ? "–" : formatFcfa(value)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y lg:hidden">
        {rows.map((row) => (
          <li key={row.enrollment_id} data-testid="creance-carte" className="space-y-2 p-3">
            <div className="flex items-start justify-between gap-3">
              <Student row={row} />
              <Delay row={row} />
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              {amounts(row).map((value, i) =>
                value === 0 ? null : (
                  <div key={headers[i]} className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{headers[i]}</dt>
                    <dd className={`font-medium tabular-nums ${i === labels.length ? "text-destructive" : ""}`}>
                      {formatFcfa(value)}
                    </dd>
                  </div>
                ),
              )}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  )
}
