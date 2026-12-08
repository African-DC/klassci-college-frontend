"use client"

import { useCallback, useState } from "react"
import type { SuppressionVariables } from "@/lib/contracts/archive"

/** Ce que la suppression attend d'une mutation : un id, et un motif facultatif. */
export interface SuppressionMutation {
  mutate: (variables: SuppressionVariables, options?: { onSuccess?: () => void }) => void
  isPending: boolean
}

/**
 * La fiche visée par une suppression, et l'envoi de la demande. Une table ou
 * une liste mobile s'en sert pour ouvrir le même dialogue que la fiche détail.
 */
export function useSuppressionFiche<T extends { id: number }>(
  mutation: SuppressionMutation,
  nomDe: (item: T) => string,
) {
  const [cible, setCible] = useState<T | null>(null)

  const ouvrir = useCallback((item: T) => setCible(item), [])
  const fermer = useCallback(() => setCible(null), [])

  const confirmer = useCallback(
    (reason: string | undefined) => {
      if (!cible) return
      mutation.mutate({ id: cible.id, reason }, { onSuccess: () => setCible(null) })
    },
    [cible, mutation],
  )

  return {
    ouvrir,
    fermer,
    confirmer,
    nom: cible ? nomDe(cible) : null,
    isPending: mutation.isPending,
  }
}
