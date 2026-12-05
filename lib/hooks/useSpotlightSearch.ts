"use client"

import { useQuery } from "@tanstack/react-query"
import type { SearchResult } from "@/lib/contracts/search"
import { searchApi } from "@/lib/api/search"
import { canSearch, normalizedSearch, searchScopes } from "@/lib/spotlight/remote"
import { useDebounce } from "./useDebounce"

export function useSpotlightSearch({ query, open, permissions, ready, userId, role, tenantId, accessToken, types }: {
  query: string
  open: boolean
  permissions: readonly string[]
  ready: boolean
  userId?: string
  role?: string
  tenantId?: string
  accessToken?: string
  types?: readonly SearchResult["type"][]
}) {
  const normalized = normalizedSearch(query)
  const debounced = useDebounce(normalized, 250)
  const scopes = searchScopes(permissions, types ?? ["student", "class", "teacher", "parent", "enrollment"])
  // Tenant is part of the key even on the shared college domain. Never key by the raw JWT.
  const eligible = process.env.NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH === "true"
    && open && ready && Boolean(userId && tenantId && accessToken) && scopes.length > 0 && canSearch(normalized)
  const waiting = eligible && normalized !== debounced
  const enabled = eligible && !waiting
  const result = useQuery({
    queryKey: ["spotlight", tenantId ?? "", userId ?? "", role ?? "", scopes, permissions.includes("payments:read:all"), types ?? null, enabled ? debounced : ""],
    queryFn: ({ signal }) => {
      if (!accessToken) throw new Error("Session indisponible")
      return searchApi.find(debounced, signal, accessToken, types)
    },
    enabled,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  return { ...result, enabled, waiting }
}
