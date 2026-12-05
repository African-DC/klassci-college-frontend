"use client"

import { useQuery } from "@tanstack/react-query"
import { searchApi } from "@/lib/api/search"

export function useSpotlightSuggestions({ open, ready, permissions, userId, role, tenantId, accessToken }: {
  open: boolean
  ready: boolean
  permissions: readonly string[]
  userId?: string
  role?: string
  tenantId?: string
  accessToken?: string
}) {
  const canReview = permissions.includes("enrollments:read") && permissions.includes("enrollments:validate")
  const canReadAbsences = permissions.includes("attendance:read") && permissions.includes("admin:students:read")
  const canReadGrades = permissions.includes("grades:read") && permissions.includes("grades:write") && permissions.includes("admin:students:read")
  const canReadFinance = permissions.includes("payments:read") && permissions.includes("payments:read:all")
  const enabled = process.env.NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH === "true"
    && open && ready && Boolean(tenantId && userId && role && accessToken)
    && (canReview || canReadAbsences || canReadGrades || canReadFinance)
  const result = useQuery({
    queryKey: ["spotlight-suggestions", tenantId ?? "", userId ?? "", role ?? "", canReview, canReadAbsences, canReadGrades, canReadFinance, enabled],
    queryFn: ({ signal }) => {
      if (!enabled || !accessToken) throw new Error("Session indisponible")
      return searchApi.suggestions(signal, accessToken)
    },
    enabled,
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: 60_000,
    placeholderData: undefined,
  })
  // Never expose stale data during refresh, errors or an identity/scope change.
  return {
    reviewCount: enabled && canReview && !result.isFetching && !result.isError
      ? result.data?.enrollment_review_count ?? null : null,
    pendingEvaluationCount: enabled && canReadGrades && !result.isFetching && !result.isError
      ? result.data?.pending_evaluation_count ?? null : null,
    unpaidFeeLineCount: enabled && canReadFinance && !result.isFetching && !result.isError
      ? result.data?.unpaid_fee_line_count ?? null : null,
    absenceCount: enabled && canReadAbsences && !result.isFetching && !result.isError
      ? result.data?.attendance_absent_count ?? null : null,
  }
}
