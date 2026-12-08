"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { receivablesApi } from "@/lib/api/receivables"
import type { AgingFilters } from "@/lib/contracts/receivables"

export const receivableKeys = {
  lists: ["receivables", "aging"] as const,
  file: (studentId: number) => ["receivables", "file", studentId] as const,
  aging: (filters: AgingFilters | null, page: number) => ["receivables", "aging", filters, page] as const,
}

export const AGING_PAGE_SIZE = 20

/** Aucun appel tant que le droit et l'année ne sont pas connus (`filters` nul). */
export function useAging(filters: AgingFilters | null, page: number) {
  return useQuery({
    queryKey: receivableKeys.aging(filters, page),
    queryFn: () => receivablesApi.aging(filters as AgingFilters, page, AGING_PAGE_SIZE),
    enabled: filters !== null,
    placeholderData: keepPreviousData,
    // Un versement se saisit sur un autre poste : on relit à chaque arrivée.
    staleTime: 0,
  })
}
