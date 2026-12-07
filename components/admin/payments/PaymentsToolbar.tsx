"use client"

import { Landmark, Search, SlidersHorizontal, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useBrouillonUrl } from "@/lib/hooks/useBrouillonUrl"

interface PaymentsToolbarProps {
  recherche: string
  onRecherche: (valeur: string) => void
  statut: string
  onStatut: (valeur: string | undefined) => void
  /** Le compte affiché sur « Filtres (n) ». */
  nombreFiltres: number
  onOuvrirFiltres: () => void
  /** Absent quand l'année ne compte aucune prise en charge : le bouton n'existe pas. */
  financement?: { nombre?: number; onOuvrir: () => void }
}

/**
 * La seule barre de commandes de la liste : recherche, statut, filtres, et
 * prises en charge quand elles existent. Quatre commandes au plus, pour que la
 * première ligne reste dans l'écran d'un téléphone de 360 px.
 */
export function PaymentsToolbar({
  recherche,
  onRecherche,
  statut,
  onStatut,
  nombreFiltres,
  onOuvrirFiltres,
  financement,
}: PaymentsToolbarProps) {
  // Frappe au clavier : le brouillon suit la touche, l'adresse reçoit la valeur après une pause.
  const [brouillon, setBrouillon] = useBrouillonUrl(recherche, onRecherche)

  return (
    <div data-toolbar="paiements" className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          aria-label="Rechercher un paiement"
          placeholder="Rechercher par élève, référence, financeur…"
          value={brouillon}
          onChange={(e) => setBrouillon(e.target.value)}
          className="h-11 pl-9 pr-11 sm:h-10"
        />
        {brouillon && (
          <button
            type="button"
            onClick={() => setBrouillon("")}
            aria-label="Effacer la recherche"
            className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Select value={statut} onValueChange={(v) => onStatut(v === "all" ? undefined : v)}>
          <SelectTrigger className="h-11 min-w-0 flex-1 sm:h-10 sm:w-[150px] sm:flex-none" aria-label="Statut des paiements">
            <SelectValue placeholder="Statut" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les statuts</SelectItem>
            <SelectItem value="pending">En attente</SelectItem>
            <SelectItem value="completed">Validé</SelectItem>
            <SelectItem value="failed">Échoué</SelectItem>
            <SelectItem value="refunded">Remboursé</SelectItem>
            <SelectItem value="cancelled">Annulé</SelectItem>
          </SelectContent>
        </Select>

        <Button
          type="button"
          variant="outline"
          className="h-11 shrink-0 gap-2 sm:h-10"
          onClick={onOuvrirFiltres}
          aria-haspopup="dialog"
        >
          <SlidersHorizontal aria-hidden="true" />
          Filtres ({nombreFiltres})
        </Button>

        {financement && (
          <Button
            type="button"
            variant="outline"
            className="h-11 min-w-0 gap-2 sm:h-10"
            onClick={financement.onOuvrir}
            aria-haspopup="dialog"
          >
            <Landmark aria-hidden="true" />
            <span className="truncate">
              Prises en charge{financement.nombre !== undefined ? ` (${financement.nombre})` : ""}
            </span>
          </Button>
        )}
      </div>
    </div>
  )
}
