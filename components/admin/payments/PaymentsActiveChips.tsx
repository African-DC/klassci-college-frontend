"use client"

import { X } from "lucide-react"
import type { CleJournal, PuceJournal } from "@/lib/payment-journal-url"

interface PaymentsActiveChipsProps {
  puces: PuceJournal[]
  onRetirer: (cle: CleJournal) => void
  onTout: () => void
}

/**
 * Chaque restriction en vigueur, dite en toutes lettres et retirable d'un geste.
 * La rangée n'existe que s'il y en a une : sans filtre, l'écran n'a rien à dire
 * de plus que la liste.
 */
export function PaymentsActiveChips({ puces, onRetirer, onTout }: PaymentsActiveChipsProps) {
  if (puces.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Filtres actifs" role="group">
      {puces.map((puce) => (
        <button
          key={puce.cle}
          type="button"
          onClick={() => onRetirer(puce.cle)}
          aria-label={`Retirer le filtre : ${puce.libelle}`}
          className="inline-flex h-11 max-w-full items-center gap-1.5 rounded-full border border-primary/25 bg-primary/5 px-3 text-xs font-medium text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8"
        >
          <span className="truncate">{puce.libelle}</span>
          <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </button>
      ))}
      {puces.length > 1 && (
        <button
          type="button"
          onClick={onTout}
          className="inline-flex h-11 items-center rounded-md px-2 text-xs font-medium text-muted-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8"
        >
          Tout effacer
        </button>
      )}
    </div>
  )
}
