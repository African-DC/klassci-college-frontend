"use client"

import { useQuery } from "@tanstack/react-query"
import { searchApi } from "@/lib/api/search"
import type { SearchResult } from "@/lib/contracts/search"
import { searchScopes, visibleSearchResults } from "@/lib/spotlight/remote"

export function useSpotlightPreview({ item, open, ready, permissions, userId, role, tenantId, accessToken }: {
  item: SearchResult | null
  open: boolean
  ready: boolean
  permissions: readonly string[]
  userId?: string
  role?: string
  tenantId?: string
  accessToken?: string
}) {
  const enabled = process.env.NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH === "true"
    && open && ready && Boolean(userId && tenantId && accessToken)
    && !!item && visibleSearchResults([item], permissions).length === 1
  const result = useQuery({
    queryKey: ["spotlight-preview", tenantId ?? "", userId ?? "", role ?? "", searchScopes(permissions), permissions.includes("payments:read:all"),
      enabled ? item?.type : null, enabled ? item?.id : null],
    queryFn: ({ signal }) => {
      if (!item || !accessToken) throw new Error("Session indisponible")
      return searchApi.preview(item, signal, accessToken)
    },
    enabled,
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  return { ...result, enabled }
}
