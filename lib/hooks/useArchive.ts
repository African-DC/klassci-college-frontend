"use client"

import { useListeInfinie } from "./useListeInfinie"
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { archiveApi } from "@/lib/api/archive"
import { dashboardKeys } from "./useDashboard"
import {
  ARCHIVABLE_ENTITIES,
  type ArchivableEntity,
  type ArchiveQuery,
  type TrashRetentionUpdate,
} from "@/lib/contracts/archive"

export const archiveKeys = {
  all: ["archive"] as const,
  list: (query: ArchiveQuery) => ["archive", "list", query] as const,
  retention: ["archive", "retention"] as const,
}

/** Le délai de la corbeille : lu une fois, il ne change que par le réglage. */
export function useTrashRetention() {
  return useQuery({
    queryKey: archiveKeys.retention,
    queryFn: () => archiveApi.readRetention(),
    staleTime: 1000 * 60 * 5,
  })
}

export function useUpdateTrashRetention() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: TrashRetentionUpdate) => archiveApi.updateRetention(data),
    onSuccess: (retention) => {
      queryClient.setQueryData(archiveKeys.retention, retention)
      toast.success("Délai de la corbeille enregistré")
    },
    onError: (error) => {
      toast.error("Enregistrement impossible", { description: error.message })
    },
  })
}

/**
 * La corbeille. Volontairement peu de cache : après une mise à la corbeille
 * faite depuis une autre fiche, l'écran doit montrer l'élément qui vient
 * d'arriver, sinon l'utilisateur croit que son geste n'a pas abouti et le refait.
 */
export function useArchiveList(query: ArchiveQuery) {
  return useQuery({
    queryKey: archiveKeys.list(query),
    queryFn: () => archiveApi.list(query),
    staleTime: 15_000,
  })
}

/** useArchiveList, chargé au fil du défilement. */
export function useInfiniteArchiveList(query: ArchiveQuery) {
  return useListeInfinie(archiveKeys.list(query), (page) => archiveApi.list({ ...query, page }))
}

/**
 * Après une mise à la corbeille, une restauration ou une purge, la fiche a
 * changé d'état des deux côtés : la corbeille et la liste métier d'origine.
 * On invalide donc précisément ces deux racines, pas tout le cache.
 */
export function invalidateCorbeille(queryClient: QueryClient, entity: ArchivableEntity): void {
  queryClient.invalidateQueries({ queryKey: archiveKeys.all })
  queryClient.invalidateQueries({ queryKey: [ARCHIVABLE_ENTITIES[entity].queryKey] })
  // Les compteurs d'en-tête viennent du résumé : une restauration les fait remonter.
  queryClient.invalidateQueries({ queryKey: dashboardKeys.summary })
}

/**
 * Sort une fiche de la corbeille, depuis le bouton « Annuler » d'une notification
 * qui peut survivre à la page d'origine : on prend donc le client de requêtes en
 * argument, pas le cycle de vie d'un hook démonté.
 */
export async function restaurerFiche(
  queryClient: QueryClient,
  entity: ArchivableEntity,
  id: number,
): Promise<void> {
  try {
    await archiveApi.restore(entity, id)
  } catch (error) {
    toast.error("Restauration impossible", {
      description: error instanceof Error ? error.message : undefined,
    })
    return
  }
  invalidateCorbeille(queryClient, entity)
  toast.success("Dossier restauré", { description: "Il réapparaît dans les listes." })
}

export function useRestoreEntity() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ entity, id }: { entity: ArchivableEntity; id: number }) =>
      archiveApi.restore(entity, id),
    onSuccess: (_data, variables) => {
      invalidateCorbeille(queryClient, variables.entity)
      toast.success("Dossier restauré", {
        description: "Il réapparaît dans les listes.",
      })
    },
    onError: (error) => {
      toast.error("Restauration impossible", { description: error.message })
    },
  })
}

interface PurgeVariables {
  entity: ArchivableEntity
  id: number
  reason: string
}

/** Suppression définitive : le motif est obligatoire, à la différence de la corbeille. */
export function usePurgeEntity() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ entity, id, reason }: PurgeVariables) => archiveApi.purge(entity, id, reason),
    onSuccess: (_data, variables) => {
      invalidateCorbeille(queryClient, variables.entity)
      toast.success("Suppression définitive effectuée", {
        description: "Le motif a été enregistré et transmis à la direction.",
      })
    },
    onError: (error) => {
      toast.error("Suppression impossible", { description: error.message })
    },
  })
}
