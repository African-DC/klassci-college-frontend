"use client"

import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatAmount } from "@/lib/utils/money"
import type { FundingSummary, FundingSummaryAmounts } from "@/lib/contracts/payment-funding-summary"

/** Le tableau de bureau : un organisme par ligne, le total en pied. */
export function FundingSummaryTable({ data }: { data: FundingSummary }) {
  return (
    <div className="hidden md:block">
      <Table aria-label="Prises en charge par organisme financeur">
        <TableHeader>
          <TableRow>
            <TableHead>Organisme</TableHead>
            <TableHead className="text-right">Versements</TableHead>
            <TableHead className="text-right">Enregistré</TableHead>
            <TableHead className="text-right">En attente</TableHead>
            <TableHead className="text-right">Validé</TableHead>
            <TableHead className="text-right">Rejeté</TableHead>
            <TableHead className="text-right">Annulé</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.organizations.map((row) => (
            <TableRow key={row.funding_organization_id}>
              <TableCell>
                <p className="font-medium">{row.name}</p>
                {row.category_name && (
                  <p className="text-xs text-muted-foreground">{row.category_name}</p>
                )}
              </TableCell>
              <TableCell className="text-right tabular-nums">{row.payment_count}</TableCell>
              <TableCell className="text-right tabular-nums">{formatAmount(row.total_recorded)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatAmount(row.total_pending)}</TableCell>
              <TableCell className="text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatAmount(row.total_validated)}
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatAmount(row.total_rejected)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatAmount(row.total_cancelled)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TotalRow totaux={data.totals} />
      </Table>
    </div>
  )
}

function TotalRow({ totaux }: { totaux: FundingSummaryAmounts }) {
  return (
    <TableFooter>
      <TableRow className="font-semibold">
        <TableCell>Total</TableCell>
        <TableCell className="text-right tabular-nums">{totaux.payment_count}</TableCell>
        <TableCell className="text-right tabular-nums">{formatAmount(totaux.total_recorded)}</TableCell>
        <TableCell className="text-right tabular-nums">{formatAmount(totaux.total_pending)}</TableCell>
        <TableCell className="text-right tabular-nums text-emerald-700 dark:text-emerald-400">
          {formatAmount(totaux.total_validated)}
        </TableCell>
        <TableCell className="text-right tabular-nums">{formatAmount(totaux.total_rejected)}</TableCell>
        <TableCell className="text-right tabular-nums">{formatAmount(totaux.total_cancelled)}</TableCell>
      </TableRow>
    </TableFooter>
  )
}
