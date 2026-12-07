"use client"

import { useState } from "react"
import { ChevronRight, Landmark } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { DataError } from "@/components/shared/DataError"
import { formatFcfa } from "@/lib/utils/money"
import type { FundingSummary, FundingSummaryAmounts, FundingSummaryRow } from "@/lib/contracts/payment-funding-summary"
import {
  SEUIL_RECHERCHE_ORGANISMES,
  filtrerOrganismes,
  trierOrganismes,
} from "@/components/admin/payments/payment-funding-view"

export interface RequeteFinancement {
  data: FundingSummary | undefined
  isLoading: boolean
  isError: boolean
  error: Error | null
  refetch: () => void
}

interface PaymentsFundingSheetProps {
  open: boolean
  onOpenChange: (ouvert: boolean) => void
  requete: RequeteFinancement
  /** Vrai quand le serveur ne renvoie que la caisse de la personne connectée. */
  cloisonne: boolean
  /** Filtre la liste sur cet organisme, puis la feuille se referme. */
  onChoisir: (organisme: { id: number; name: string }) => void
}

/**
 * Les prises en charge par organisme, dans une feuille latérale.
 *
 * Chaque organisme est un bouton : il filtre le journal sur lui-même. Le
 * récapitulatif n'occupe plus la page, mais il reste à une ouverture, avec
 * ses montants en attente en tête et son total toujours visible en pied.
 */
export function PaymentsFundingSheet({ open, onOpenChange, requete, cloisonne, onChoisir }: PaymentsFundingSheetProps) {
  const [recherche, setRecherche] = useState("")
  const data = requete.data
  const organismes = data?.organizations ?? []
  const visibles = trierOrganismes(filtrerOrganismes(organismes, recherche))

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="space-y-1 border-b p-4 pr-12 text-left">
          <SheetTitle className="flex items-center gap-2">
            <Landmark className="h-4 w-4" aria-hidden="true" />
            Prises en charge par organisme
          </SheetTitle>
          <SheetDescription>
            {cloisonne ? "Vos versements uniquement" : "Tous les versements du périmètre"}, en FCFA, suivant les filtres du journal.
            {" "}Seul le montant validé est définitivement encaissé ; les autres colonnes ne sont pas acquises.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {requete.isError ? (
            <DataError
              message="Impossible de charger les prises en charge"
              error={requete.error}
              onRetry={() => void requete.refetch()}
              compact
            />
          ) : requete.isLoading && !data ? (
            <div className="space-y-2">
              <Skeleton className="h-20 w-full rounded-lg" />
              <Skeleton className="h-20 w-full rounded-lg" />
            </div>
          ) : (
            <>
              {organismes.length > SEUIL_RECHERCHE_ORGANISMES && (
                <Input
                  type="search"
                  aria-label="Rechercher un organisme"
                  placeholder="Rechercher un organisme…"
                  value={recherche}
                  onChange={(e) => setRecherche(e.target.value)}
                  className="h-11"
                />
              )}
              {visibles.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {organismes.length === 0
                    ? "Aucune prise en charge sur ce périmètre."
                    : `Aucun organisme ne correspond à « ${recherche} ».`}
                </p>
              )}
              <ul className="space-y-2">
                {visibles.map((ligne) => (
                  <li key={ligne.funding_organization_id}>
                    <FundingRow
                      ligne={ligne}
                      onChoisir={() => onChoisir({ id: ligne.funding_organization_id, name: ligne.name })}
                    />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {data && organismes.length > 0 && (
          <section aria-label="Total des prises en charge" className="border-t bg-background p-4">
            <p className="mb-2 text-sm font-semibold">Total</p>
            <AmountGrid amounts={data.totals} />
          </section>
        )}
      </SheetContent>
    </Sheet>
  )
}

function FundingRow({ ligne, onChoisir }: { ligne: FundingSummaryRow; onChoisir: () => void }) {
  return (
    <button
      type="button"
      onClick={onChoisir}
      className="flex min-h-11 w-full flex-col gap-2 rounded-lg border border-border/60 bg-muted/40 p-3 text-left transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex w-full items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{ligne.name}</span>
          {ligne.category_name && <span className="block text-xs text-muted-foreground">{ligne.category_name}</span>}
        </span>
        <span className="flex shrink-0 items-center text-xs font-medium text-primary">
          Voir ses versements
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </span>
      </span>
      {/* Un bouton n'accepte que du contenu phrasé : la grille reste en spans. */}
      <span className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
        {montants(ligne).map((m) => (
          <span key={m.libelle} className="min-w-0">
            <span className="block text-xs text-muted-foreground">{m.libelle}</span>
            <span className={`block tabular-nums ${m.valide ? "font-semibold text-emerald-700 dark:text-emerald-400" : ""}`}>{m.valeur}</span>
          </span>
        ))}
      </span>
    </button>
  )
}

function AmountGrid({ amounts }: { amounts: FundingSummaryAmounts }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
      {montants(amounts).map((m) => (
        <div key={m.libelle} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{m.libelle}</dt>
          <dd className={`tabular-nums ${m.valide ? "font-semibold text-emerald-700 dark:text-emerald-400" : ""}`}>{m.valeur}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Les six colonnes d'un organisme, dans l'ordre du tableau d'origine. */
function montants(amounts: FundingSummaryAmounts): { libelle: string; valeur: string; valide?: boolean }[] {
  return [
    { libelle: "Versements", valeur: String(amounts.payment_count) },
    { libelle: "Enregistré", valeur: formatFcfa(amounts.total_recorded) },
    { libelle: "En attente", valeur: formatFcfa(amounts.total_pending) },
    { libelle: "Validé", valeur: formatFcfa(amounts.total_validated), valide: true },
    { libelle: "Rejeté", valeur: formatFcfa(amounts.total_rejected) },
    { libelle: "Annulé", valeur: formatFcfa(amounts.total_cancelled) },
  ]
}
