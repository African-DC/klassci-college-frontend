"use client"

import { useQuery } from "@tanstack/react-query"
import { searchApi } from "@/lib/api/search"
import { canSearch, normalizedSearch, searchScopes } from "@/lib/spotlight/remote"
import { useDebounce } from "./useDebounce"

export function useSpotlightSearch({ query, open, permissions, ready, userId, role }: {
  query: string
  open: boolean
  permissions: readonly string[]
  ready: boolean
  userId?: string
  role?: string
}) {
  const normalized = normalizedSearch(query)
  const debounced = useDebounce(normalized, 250)
  const scopes = searchScopes(permissions)
  // Build-time rollout flag. Hosts have separate browser origins and query clients.
  const eligible = process.env.NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH === "true"
    && open && ready && Boolean(userId) && scopes.length > 0 && canSearch(normalized)
  const waiting = eligible && normalized !== debounced
  const enabled = eligible && !waiting
  const result = useQuery({
    queryKey: ["spotlight", userId ?? "", role ?? "", scopes, enabled ? debounced : ""],
    queryFn: ({ signal }) => searchApi.find(debounced, signal),
    enabled,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  return { ...result, enabled, waiting }
}
