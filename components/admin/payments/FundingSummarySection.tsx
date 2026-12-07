"use client"

import { Landmark } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { DataError } from "@/components/shared/DataError"
import { usePaymentFundingSummary } from "@/lib/hooks/usePaymentFundingSummary"
import type { PaymentListParams } from "@/lib/contracts/payment"
import { FundingSummaryTable } from "./FundingSummaryTable"
import { FundingSummaryCards } from "./FundingSummaryCards"

interface FundingSummarySectionProps {
  academicYearId: number | undefined
  /** Les critères du journal affiché : le tableau suit la liste, pas l'année seule. */
  filtres: PaymentListParams
  /** Faux tant que le périmètre n'est pas complet (année ou date absente). */
  enabled: boolean
  /** Vrai quand le serveur ne renvoie que la caisse de l'appelant. */
  cloisonne: boolean
}

/**
 * Les prises en charge par organisme financeur, au-dessus de la liste.
 *
 * L'écran n'affiche que le récapitulatif : la décision de rattacher ou non
 * un versement à un organisme reste sur la fiche de chaque versement.
 */
export function FundingSummarySection({ academicYearId, filtres, enabled, cloisonne }: FundingSummarySectionProps) {
  const { data, isLoading, isError, error, refetch } = usePaymentFundingSummary(
    academicYearId,
    filtres,
    enabled,
  )

  return (
    <Card className="border-0 shadow-sm ring-1 ring-border" aria-labelledby="funding-summary-title">
      <CardHeader className="space-y-1 pb-3">
        <CardTitle id="funding-summary-title" className="flex items-center gap-2 text-base">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Landmark className="h-4 w-4" aria-hidden="true" />
          </span>
          Prises en charge par organisme
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          {cloisonne ? "Vos versements uniquement" : "Tous les versements du périmètre"}, en FCFA, suivant les filtres du journal.
        </p>
        <p className="text-sm text-muted-foreground">
          Seul le montant Validé est définitivement encaissé ; les autres colonnes ne sont pas acquises.
        </p>
      </CardHeader>

      <CardContent className="p-0">
        {!enabled ? (
          <p className="px-4 pb-4 text-sm text-muted-foreground">
            Choisissez une année scolaire ou une date valide pour afficher les prises en charge.
          </p>
        ) : isError ? (
          <div className="p-4">
            <DataError
              message="Impossible de charger les prises en charge"
              error={error}
              onRetry={() => void refetch()}
              compact
            />
          </div>
        ) : isLoading || !data ? (
          <div className="space-y-2 p-4" aria-busy="true" aria-label="Chargement des prises en charge">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-12 rounded-lg" />
            ))}
          </div>
        ) : data.organizations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
            <Landmark className="mb-3 h-8 w-8 opacity-40" aria-hidden="true" />
            <p className="text-sm font-medium">Aucune prise en charge sur ce périmètre</p>
            <p className="mt-1 text-xs">Les organismes apparaîtront ici dès qu’un versement institutionnel sera enregistré.</p>
          </div>
        ) : (
          <>
            <FundingSummaryTable data={data} />
            <FundingSummaryCards data={data} />
          </>
        )}
      </CardContent>
    </Card>
  )
}
