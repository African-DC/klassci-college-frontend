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
    queryKey: ["spotlight-capability", tenantId, userId, role, enabled],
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
  return {
    remoteEnabled: enabled && result.isSuccess && !result.isFetching && result.data === true,
  }
}
