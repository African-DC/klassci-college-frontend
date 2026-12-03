import { apiFetch, safeValidate } from "./client"
import { SpotlightSuggestionsSchema, type SpotlightSuggestions, SearchResponseSchema, SearchPreviewSchema, type SearchResponse, type SearchPreview, type SearchResult } from "@/lib/contracts/search"

export const searchApi = {
  async suggestions(signal: AbortSignal, accessToken: string): Promise<SpotlightSuggestions> {
    const data = await apiFetch<unknown>("/admin/search/suggestions", {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
      cache: "no-store",
    })
    return safeValidate(SpotlightSuggestionsSchema, data, "GET /admin/search/suggestions")
  },
  async find(query: string, signal: AbortSignal, accessToken: string, types?: readonly SearchResult["type"][]): Promise<SearchResponse> {
    // Explicitly bind this request to the session that owns the query key,
    // not a possibly stale token from the shared client's short session cache.
    const data = await apiFetch<unknown>("/admin/search", {
      method: "POST",
      body: JSON.stringify({ q: query, ...(types ? { types } : {}) }),
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
      cache: "no-store",
    })
    return safeValidate(SearchResponseSchema, data, "POST /admin/search")
  },
  async preview(item: Pick<SearchResult, "type" | "id">, signal: AbortSignal, accessToken: string): Promise<SearchPreview> {
    const data = await apiFetch<unknown>("/admin/search/preview", {
      method: "POST",
      body: JSON.stringify({ type: item.type, id: item.id }),
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
      cache: "no-store",
    })
    const result = safeValidate(SearchPreviewSchema, data, "POST /admin/search/preview")
    if (result.type !== item.type || result.id !== item.id) throw new Error("Aperçu inattendu")
    return result
  },
}
