import {
  DocumentReleaseStatusSchema,
  type DocumentReleaseStatus,
} from "@/lib/contracts/document-release"
import { apiFetch, safeValidate } from "./client"

export const documentReleaseApi = {
  /** Dit si les documents de cet élève sortiraient, et sinon de combien. */
  status: async (studentId: number, accessToken?: string, signal?: AbortSignal): Promise<DocumentReleaseStatus> => {
    const json = await apiFetch<unknown>(`/students/${studentId}/documents/release-status`, {
      ...(accessToken ? { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" as const } : {}),
      signal,
    })
    return safeValidate(
      DocumentReleaseStatusSchema,
      json,
      `GET /students/${studentId}/documents/release-status`,
    )
  },
}
