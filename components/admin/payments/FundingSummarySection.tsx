"use client"

import { Landmark } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DataError } from "@/components/shared/DataError"
import { usePermissions } from "@/lib/hooks/usePermissions"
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
  // Le droit qui ouvre déjà le catalogue des organismes dans les paramètres.
  const visible = usePermissions().has("funding:read") && enabled
  const { data, isError, error, refetch } = usePaymentFundingSummary(
    academicYearId,
    filtres,
    visible,
  )

  // Rien à montrer tant qu'aucune prise en charge n'existe : une école qui n'a
  // pas activé la fonction ne doit voir ni bloc vide, ni squelette qui clignote.
  if (!visible || (!isError && !data?.organizations.length)) return null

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
        {isError ? (
          <div className="p-4">
            <DataError
              message="Impossible de charger les prises en charge"
              error={error}
              onRetry={() => void refetch()}
              compact
            />
          </div>
        ) : data && (
          <>
            <FundingSummaryTable data={data} />
            <FundingSummaryCards data={data} />
          </>
        )}
      </CardContent>
    </Card>
  )
}
