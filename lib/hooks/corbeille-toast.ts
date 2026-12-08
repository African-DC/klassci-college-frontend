"use client"

import { toast } from "sonner"

/** Le temps de se raviser : assez long pour lire le message, sans rester à l'écran. */
export const DUREE_ANNULATION_MS = 8000

export const LIBELLE_OUVRIR_CORBEILLE = "Ouvrir la corbeille"

interface NotificationMiseACorbeille {
  /** Rétablit la fiche : le bouton « Annuler » de la notification. */
  onAnnuler: () => void
  /** Mène à la corbeille, pour retrouver la fiche plus tard. */
  onOuvrirCorbeille: () => void
}

/**
 * Confirme une mise à la corbeille, avec de quoi revenir en arrière tout de
 * suite. Le toast survit à la navigation : la fiche quitte sa page et l'annulation
 * doit rester possible depuis la liste où l'on atterrit.
 */
export function notifierMiseACorbeille({ onAnnuler, onOuvrirCorbeille }: NotificationMiseACorbeille): void {
  toast.success("Dossier mis à la corbeille", {
    duration: DUREE_ANNULATION_MS,
    action: { label: "Annuler", onClick: () => onAnnuler() },
    cancel: { label: LIBELLE_OUVRIR_CORBEILLE, onClick: () => onOuvrirCorbeille() },
  })
}
