import { apiFetch, safeValidate } from "./client"
import { SearchResponseSchema, type SearchResponse } from "@/lib/contracts/search"

export const searchApi = {
  async find(query: string, signal: AbortSignal, accessToken: string): Promise<SearchResponse> {
    // Explicitly bind this request to the session that owns the query key,
    // not a possibly stale token from the shared client's short session cache.
    const data = await apiFetch<unknown>("/admin/search", {
      method: "POST",
      body: JSON.stringify({ q: query }),
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
      cache: "no-store",
    })
    return safeValidate(SearchResponseSchema, data, "POST /admin/search")
  },
}
