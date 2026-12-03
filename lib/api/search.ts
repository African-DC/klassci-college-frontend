import { apiFetch, safeValidate } from "./client"
import { SearchResponseSchema, type SearchResponse } from "@/lib/contracts/search"

export const searchApi = {
  async find(query: string, signal: AbortSignal): Promise<SearchResponse> {
    const params = new URLSearchParams({ q: query })
    const data = await apiFetch<unknown>(`/admin/search?${params}`, { signal, cache: "no-store" })
    return safeValidate(SearchResponseSchema, data, "GET /admin/search")
  },
}
