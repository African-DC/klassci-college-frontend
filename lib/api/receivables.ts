import { AgingResponseSchema, type AgingFilters, type AgingResponse } from "@/lib/contracts/receivables"
import { CollectionFileSchema, type CollectionEventInput, type CollectionFile } from "@/lib/contracts/collection"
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

  file: async (studentId: number): Promise<CollectionFile> => {
    const json = await apiFetch<unknown>(`/admin/receivables/students/${studentId}`)
    return safeValidate(CollectionFileSchema, json, "GET /admin/receivables/students/{id}")
  },

  addEvent: async (studentId: number, input: CollectionEventInput): Promise<CollectionFile> => {
    const json = await apiFetch<unknown>(`/admin/receivables/students/${studentId}/events`, {
      method: "POST",
      body: JSON.stringify(input),
    })
    return safeValidate(CollectionFileSchema, json, "POST /admin/receivables/students/{id}/events")
  },

  closeEvent: async (eventId: number): Promise<CollectionFile> => {
    const json = await apiFetch<unknown>(`/admin/receivables/events/${eventId}/close`, { method: "POST" })
    return safeValidate(CollectionFileSchema, json, "POST /admin/receivables/events/{id}/close")
  },
}
