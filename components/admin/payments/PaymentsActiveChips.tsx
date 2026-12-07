"use client"

import { TriangleAlert, X } from "lucide-react"
import { CLES_PERIODE, type CleJournal, type PuceJournal } from "@/lib/payment-journal-url"

interface PaymentsActiveChipsProps {
  puces: PuceJournal[]
  onRetirer: (cle: CleJournal) => void
  onTout: () => void
}

const CLASSE_FILTRE = "inline-flex h-11 max-w-full items-center gap-1.5 rounded-full border border-primary/25 bg-primary/5 px-3 text-xs font-medium text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8"

// Ambre, texte qui passe à la ligne : une période hors défaut se lit d'un coup d'œil, même sur 360 px.
const CLASSE_ALERTE = "inline-flex min-h-11 max-w-full items-start gap-1.5 rounded-lg border border-amber-600/50 bg-amber-100 px-3 py-2 text-left text-xs font-semibold leading-snug text-amber-900 transition-colors hover:bg-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-amber-400/50 dark:bg-amber-400/15 dark:text-amber-200 sm:min-h-8 sm:py-1"

/**
 * Chaque restriction en vigueur, dite en toutes lettres et retirable d'un geste.
 * Les avertissements de période (année, périmètre) passent en tête, en ambre.
 * La rangée n'existe que s'il y a une puce : sans restriction, la liste suffit.
 */
export function PaymentsActiveChips({ puces, onRetirer, onTout }: PaymentsActiveChipsProps) {
  if (puces.length === 0) return null
  // « Effacer les filtres » ne touche pas la période : il n'apparaît que s'il y a un filtre à effacer.
  const filtres = puces.some((puce) => !CLES_PERIODE.includes(puce.cle))
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Filtres actifs" role="group">
      {puces.map((puce) => (
        <button
          key={puce.cle}
          type="button"
          onClick={() => onRetirer(puce.cle)}
          aria-label={`Retirer le filtre : ${puce.libelle}`}
          className={puce.alerte ? CLASSE_ALERTE : CLASSE_FILTRE}
        >
          {puce.alerte && <TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
          <span className={puce.alerte ? "min-w-0" : "truncate"}>{puce.libelle}</span>
          <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </button>
      ))}
      {filtres && (
        <button
          type="button"
          onClick={onTout}
          className="inline-flex h-11 items-center rounded-md px-2 text-xs font-medium text-muted-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8"
        >
          Effacer les filtres
        </button>
      )}
    </div>
  )
}
