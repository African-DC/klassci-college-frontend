"use client"

import { useQuery } from "@tanstack/react-query"
import { z } from "zod"
import { apiFetch, safeValidate } from "@/lib/api/client"
import { canSearch, normalizedSearch } from "@/lib/spotlight/remote"
import { useDebounce } from "./useDebounce"

const TeacherSearchResponseSchema = z.object({
  results: z.array(z.object({
    type: z.enum(["class", "evaluation", "student", "course"]),
    id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    label: z.string(),
    subtitle: z.string().nullish(),
    class_id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullish(),
  }).refine(item => item.type !== "student" || item.class_id != null)).max(16),
})

export function useTeacherSpotlightSearch({ query, open, tenantId, userId, accessToken }: {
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
    queryKey: ["teacher-spotlight", tenantId, userId, enabled ? debounced : ""],
    queryFn: async ({ signal }) => {
      if (!enabled || !accessToken) throw new Error("Session indisponible")
      const data = await apiFetch<unknown>("/teacher/search", {
        method: "POST",
        body: JSON.stringify({ q: debounced }),
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
        cache: "no-store",
      })
      return safeValidate(TeacherSearchResponseSchema, data, "POST /teacher/search")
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

const TeacherSuggestionsSchema = z.object({
  today_course_count: z.number().int().nonnegative().nullable(),
  pending_evaluation_count: z.number().int().nonnegative().nullable(),
  classes_without_call_count: z.number().int().nonnegative().nullable(),
})

export function useTeacherSpotlightSuggestions({ query, open, tenantId, userId, accessToken }: {
  query: string
  open: boolean
  tenantId: string
  userId: string
  accessToken?: string
}) {
  const enabled = process.env.NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH === "true" && open && !query.trim() && Boolean(tenantId && userId && accessToken)
  const result = useQuery({
    queryKey: ["teacher-spotlight-suggestions", tenantId, userId, enabled],
    queryFn: async ({ signal }) => {
      if (!enabled || !accessToken) throw new Error("Session indisponible")
      const data = await apiFetch<unknown>("/teacher/search/suggestions", {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
        cache: "no-store",
      })
      return safeValidate(TeacherSuggestionsSchema, data, "GET /teacher/search/suggestions")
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
