"use client"

import { Receipt } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { DataError } from "@/components/shared/DataError"
import { PaymentsTable } from "@/components/admin/payments/PaymentsTable"
import { PaymentsCardList } from "@/components/admin/payments/PaymentsCardList"
import type { EtatPerimetre } from "@/lib/hooks/usePaymentsJournal"
import type { Payment } from "@/lib/contracts/payment"

interface PaymentsListProps {
  perimetre: EtatPerimetre
  payments: Payment[]
  enChargement: boolean
  /** Présent quand la requête a échoué. Une panne n'est jamais montrée comme une liste vide. */
  erreur?: { error: Error | null; onRetry: () => void }
  /** Une restriction est active : le message d'absence le dit, et propose de la lever. */
  filtre: boolean
  /** Un autre périmètre que celui par défaut : l'absence de ligne ne veut pas dire « pas encore créé ». */
  horsDefaut: boolean
  onReinitialiser: () => void
  downloadingId: number | null
  onPreviewReceipt: (payment: Payment) => void
  onValidate: (payment: Payment) => void
  onCancel: (payment: Payment) => void
  mayCheckFunding: boolean
}

/**
 * La liste des versements, et ses cinq états possibles : périmètre incomplet,
 * panne, chargement, aucun résultat, résultats. Chacun a son texte : une
 * panne ne doit jamais ressembler à une caisse vide.
 */
export function PaymentsList(props: PaymentsListProps) {
  const { perimetre, payments, enChargement, erreur, filtre } = props

  if (perimetre === "sans-annee") {
    return <Message titre="Aucune année scolaire" texte="Créez l’année scolaire pour voir les paiements de l’établissement." />
  }
  if (perimetre === "annee-inconnue") {
    return <Message titre="Année introuvable" texte="L’année demandée n’existe pas. Retirez sa puce, en haut, pour revenir à l’année en cours." icone />
  }
  if (perimetre === "chargement" || (enChargement && payments.length === 0 && !erreur)) {
    return <ListeSquelette />
  }
  if (erreur && payments.length === 0) {
    return (
      <Card className="border-0 shadow-sm ring-1 ring-border">
        <CardContent className="p-4">
          <DataError message="Impossible de charger les paiements." error={erreur.error} onRetry={erreur.onRetry} />
        </CardContent>
      </Card>
    )
  }
  if (payments.length === 0) {
    return filtre ? (
      <Message
        titre="Aucun paiement ne correspond à ces filtres"
        texte="Essayez de modifier vos filtres."
        icone
        action={<Button type="button" variant="outline" className="h-11" onClick={props.onReinitialiser}>Réinitialiser les filtres</Button>}
      />
    ) : props.horsDefaut ? (
      <Message titre="Aucun paiement sur ce périmètre" texte="Choisissez un autre périmètre dans Filtres." icone />
    ) : (
      <Message titre="Aucun paiement trouvé" texte="Créez votre premier paiement." icone />
    )
  }

  // `clip` et non `hidden` : il arrondit les coins sans empêcher l'en-tête de rester collé.
  return (
    <Card className="overflow-clip border-0 shadow-sm ring-1 ring-border">
      <CardContent className="p-0">
        {erreur && (
          <div className="p-3">
            <DataError message="Une partie de la liste n’a pas pu être chargée." error={erreur.error} onRetry={erreur.onRetry} compact />
          </div>
        )}
        <PaymentsTable
          payments={payments}
          downloadingId={props.downloadingId}
          onPreviewReceipt={props.onPreviewReceipt}
          onValidate={props.onValidate}
          onCancel={props.onCancel}
          mayCheckFunding={props.mayCheckFunding}
        />
        <PaymentsCardList
          payments={payments}
          onPreviewReceipt={props.onPreviewReceipt}
          onValidate={props.onValidate}
          onCancel={props.onCancel}
          mayCheckFunding={props.mayCheckFunding}
        />
      </CardContent>
    </Card>
  )
}

function ListeSquelette() {
  return (
    <div className="space-y-2 rounded-xl border bg-card p-3 shadow-sm" aria-busy="true" aria-label="Chargement des paiements">
      {Array.from({ length: 5 }).map((_, i) => (
        <Skeleton key={i} className="h-16 rounded-lg" />
      ))}
    </div>
  )
}

function Message({
  titre,
  texte,
  icone,
  action,
  role,
}: {
  titre: string
  texte: string
  icone?: boolean
  action?: React.ReactNode
  role?: "alert"
}) {
  return (
    <div role={role} className="flex flex-col items-center justify-center gap-2 rounded-xl border bg-card px-4 py-12 text-center text-muted-foreground shadow-sm">
      {icone && <Receipt className="mb-1 h-10 w-10 opacity-40" aria-hidden="true" />}
      <p className="text-sm font-medium text-foreground">{titre}</p>
      <p className="text-xs">{texte}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  )
}
