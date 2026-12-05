"use client"

import { useQuery } from "@tanstack/react-query"
import { z } from "zod"
import { apiFetch, safeValidate } from "@/lib/api/client"
import { canSearch, normalizedSearch } from "@/lib/spotlight/remote"
import type { FamilyRole } from "@/lib/spotlight/family-navigation"
import { useDebounce } from "./useDebounce"

export const FamilyResultSchema = z.object({
  type: z.enum(["child", "evaluation", "bulletin", "child_bulletin", "certificate", "attendance_certificate", "receipt"]),
  id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  label: z.string(),
  subtitle: z.string().nullish(),
  child_id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullish(),
})
const FamilyResponseSchema = z.object({ results: z.array(FamilyResultSchema).max(12) })

export function useFamilySpotlightSearch({ role, query, open, tenantId, userId, accessToken }: {
  role: FamilyRole
  query: string
  open: boolean
  tenantId: string
  userId: string
  accessToken?: string
}) {
  const normalized = normalizedSearch(query)
  const debounced = useDebounce(normalized, 250)
  const eligible = process.env.NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH === "true" && open && Boolean(tenantId && userId && accessToken) && canSearch(normalized)
  const waiting = eligible && normalized !== debounced
  const enabled = eligible && !waiting
  const result = useQuery({
    queryKey: ["family-spotlight", role, tenantId, userId, enabled ? debounced : ""],
    queryFn: async ({ signal }) => {
      if (!enabled || !accessToken) throw new Error("Session indisponible")
      const path = `/${role}/search`
      const data = await apiFetch<unknown>(path, {
        method: "POST",
        body: JSON.stringify({ q: debounced }),
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
        cache: "no-store",
      })
      return safeValidate(FamilyResponseSchema, data, `POST ${path}`)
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

const FamilySuggestionsSchema = z.object({
  published_bulletin_count: z.number().int().nonnegative().nullable(),
  today_absence_count: z.number().int().nonnegative().nullable(),
  today_course_count: z.number().int().nonnegative().nullable(),
  upcoming_evaluation_count: z.number().int().nonnegative().nullable(),
})

export function useFamilySpotlightSuggestions({ role, query, open, tenantId, userId, accessToken }: {
  role: FamilyRole
  query: string
  open: boolean
  tenantId: string
  userId: string
  accessToken?: string
}) {
  const enabled = process.env.NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH === "true" && open && !query.trim() && Boolean(tenantId && userId && accessToken)
  const result = useQuery({
    queryKey: ["family-spotlight-suggestions", role, tenantId, userId, enabled],
    queryFn: async ({ signal }) => {
      if (!enabled || !accessToken) throw new Error("Session indisponible")
      const path = `/${role}/search/suggestions`
      const data = await apiFetch<unknown>(path, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
        cache: "no-store",
      })
      return safeValidate(FamilySuggestionsSchema, data, `GET ${path}`)
    },
    enabled,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  return { ...result, enabled }
}
