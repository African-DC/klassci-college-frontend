import { AgingResponseSchema, type AgingFilters, type AgingResponse } from "@/lib/contracts/receivables"
import { apiFetch, apiFetchBlob, safeValidate } from "./client"

function query(values: object): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.set(key, String(value))
  }
  return params.toString()
}

export const receivablesApi = {
  aging: async (filters: AgingFilters, page: number, size: number): Promise<AgingResponse> => {
    const json = await apiFetch<unknown>(`/admin/receivables/aging?${query({ ...filters, page, size })}`)
    return safeValidate(AgingResponseSchema, json, "GET /admin/receivables/aging")
  },

  /** Le serveur exporte tout le filtre, pas la page affichée. */
  exportAging: (filters: AgingFilters, format: "pdf" | "xlsx"): Promise<Blob> =>
    apiFetchBlob(`/admin/receivables/aging/export?${query({ ...filters, format })}`),
}
