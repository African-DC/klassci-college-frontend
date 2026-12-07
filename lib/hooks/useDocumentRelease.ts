"use client"

import { useQuery } from "@tanstack/react-query"
import { useSession } from "next-auth/react"
import { documentReleaseApi } from "@/lib/api/document-release"

export const documentReleaseKeys = {
  status: (studentId: number) => ["document-release", studentId] as const,
  session: (studentId: number, tenantId: string, userId: string, role: string) =>
    [...documentReleaseKeys.status(studentId), tenantId, userId, role] as const,
}

/**
 * Etat de la porte de paiement d'un élève.
 *
 * Appelé avant d'afficher les boutons de téléchargement : voir « Retenu :
 * 75 000 FCFA d'échéances en retard » vaut mieux que cliquer et se prendre
 * un refus.
 */
export function useDocumentReleaseStatus(studentId: number | null) {
  const { data: session, status } = useSession()
  const tenantId = session?.tenantId ?? ""
  const userId = session?.user?.id ?? ""
  const role = session?.user?.role ?? ""
  const token = session?.accessToken
  const enabled = status === "authenticated" && !session?.error
    && studentId !== null && Boolean(tenantId && userId && role && token)
  return useQuery({
    queryKey: enabled
      ? documentReleaseKeys.session(studentId ?? 0, tenantId, userId, role)
      : documentReleaseKeys.status(0),
    queryFn: ({ signal }) => {
      if (!enabled || studentId === null || !token) throw new Error("Session indisponible")
      return documentReleaseApi.status(studentId, token, signal)
    },
    enabled,
    staleTime: 60_000,
    gcTime: 0,
    retry: false,
    placeholderData: undefined,
  })
}
