"use client"

import { useQuery } from "@tanstack/react-query"
import { useSession } from "next-auth/react"
import { authApi } from "@/lib/api/auth"

/**
 * Keep current as the prefix for existing role-mutation invalidations.
 * Never use an access token or email as a cache key.
 */
export const permissionKeys = {
  current: ["auth", "permissions"] as const,
  session: (tenantId: string, userId: string, role: string) =>
    [...permissionKeys.current, tenantId, userId, role] as const,
}

/**
 * UI affordances only: backend authorization remains authoritative.
 * A missing or failed session must never reuse another account's permissions.
 */
export function usePermissions() {
  const { data: session, status } = useSession()
  const tenantId = session?.tenantId ?? ""
  const userId = session?.user?.id ?? ""
  const role = session?.user?.role ?? ""
  const accessToken = session?.accessToken
  const enabled = status === "authenticated" && !session?.error
    && Boolean(tenantId && userId && role && accessToken)

  const { data, isLoading, isFetching, isError } = useQuery({
    queryKey: enabled ? permissionKeys.session(tenantId, userId, role) : permissionKeys.current,
    queryFn: ({ signal }) => {
      if (!enabled || !accessToken) throw new Error("Session indisponible")
      return authApi.myPermissions(accessToken, signal)
    },
    staleTime: 1000 * 60 * 5,
    gcTime: 0,
    retry: false,
    enabled,
    placeholderData: undefined,
  })

  // On a failed refresh, do not continue showing previously granted rights.
  const permissions = enabled && !isError ? data ?? [] : []
  const set = new Set(permissions)

  return {
    permissions,
    has: (slug: string) => set.has(slug),
    hasAny: (slugs: string[]) => slugs.some(s => set.has(s)),
    hasAll: (slugs: string[]) => slugs.every(s => set.has(s)),
    isLoading: status === "loading" || (enabled && isLoading),
    isFetching: enabled && isFetching,
  }
}
