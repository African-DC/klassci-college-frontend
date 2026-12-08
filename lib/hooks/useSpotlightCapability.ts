"use client"

import { useQuery } from "@tanstack/react-query"
import { useSession } from "next-auth/react"
import { apiFetch } from "@/lib/api/client"

/** The build flag is a global kill switch; tenant opt-in is required as well. */
export function useSpotlightCapability(open: boolean) {
  const { data: session, status } = useSession()
  const tenantId = session?.tenantId ?? ""
  const userId = session?.user?.id ?? ""
  const role = session?.user?.role ?? ""
  const token = session?.accessToken
  const enabled = process.env.NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH === "true"
    && open && status === "authenticated" && !session?.error
    && Boolean(tenantId && userId && role && token)

  const result = useQuery({
    // Clé stable : l'ouverture de la palette ne remet pas le drapeau à « inconnu ».
    queryKey: ["spotlight-capability", tenantId, userId, role],
    queryFn: async ({ signal }) => {
      if (!enabled || !token) throw new Error("Session indisponible")
      const data = await apiFetch<{ remote_enabled?: unknown }>("/auth/me/spotlight", {
        headers: { Authorization: `Bearer ${token}` },
        signal,
        cache: "no-store",
      })
      return data?.remote_enabled === true
    },
    enabled,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
    refetchInterval: 30_000,
    placeholderData: undefined,
  })

  // Hide remote data while the flag is unknown, refreshing, refused or invalid.
  // `recordSearch` tells "off" (build or tenant refusal) apart from "unknown" (not loaded yet),
  // so the palette never promises a name search that is not available.
  const recordSearch: RecordSearchState = process.env.NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH !== "true"
    ? "off"
    : !enabled ? "unknown" : result.isSuccess ? (result.data === true ? "on" : "off") : "unknown"
  return {
    // Le dernier drapeau connu reste valable pendant un rafraîchissement : une recherche en cours ne se vide pas.
    remoteEnabled: enabled && result.isSuccess && result.data === true,
    recordSearch,
  }
}

export type RecordSearchState = "on" | "off" | "unknown"
