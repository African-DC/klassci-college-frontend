"use client"

import { formatFcfa } from "@/lib/utils/money"
import type { FundingSummary, FundingSummaryAmounts } from "@/lib/contracts/payment-funding-summary"

/** La version téléphone : une carte par organisme, les montants en deux colonnes. */
export function FundingSummaryCards({ data }: { data: FundingSummary }) {
  return (
    <div className="space-y-2 p-3 md:hidden">
      {data.organizations.map((row) => (
        <article
          key={row.funding_organization_id}
          className="rounded-lg border border-border/60 bg-muted/40 p-4"
        >
          <h3 className="font-medium">{row.name}</h3>
          {row.category_name && (
            <p className="text-xs text-muted-foreground">{row.category_name}</p>
          )}
          <AmountGrid amounts={row} />
        </article>
      ))}
      <section className="rounded-lg border border-border bg-card p-4" aria-label="Total">
        <h3 className="font-semibold">Total</h3>
        <AmountGrid amounts={data.totals} />
      </section>
    </div>
  )
}

function AmountGrid({ amounts }: { amounts: FundingSummaryAmounts }) {
  const lignes: { libelle: string; valeur: string; valide?: boolean }[] = [
    { libelle: "Versements", valeur: String(amounts.payment_count) },
    { libelle: "Enregistré", valeur: formatFcfa(amounts.total_recorded) },
    { libelle: "En attente", valeur: formatFcfa(amounts.total_pending) },
    { libelle: "Validé", valeur: formatFcfa(amounts.total_validated), valide: true },
    { libelle: "Rejeté", valeur: formatFcfa(amounts.total_rejected) },
    { libelle: "Annulé", valeur: formatFcfa(amounts.total_cancelled) },
  ]
  return (
    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
      {lignes.map((ligne) => (
        <div key={ligne.libelle} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{ligne.libelle}</dt>
          <dd className={`tabular-nums ${ligne.valide ? "font-semibold text-emerald-700 dark:text-emerald-400" : ""}`}>
            {ligne.valeur}
          </dd>
        </div>
      ))}
    </dl>
  )
}
