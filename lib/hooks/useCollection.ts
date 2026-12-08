"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { receivablesApi } from "@/lib/api/receivables"
import type { CollectionEventInput, CollectionFile } from "@/lib/contracts/collection"
import { receivableKeys } from "@/lib/hooks/useReceivables"

export function useCollectionFile(studentId: number) {
  return useQuery({
    queryKey: receivableKeys.file(studentId),
    queryFn: () => receivablesApi.file(studentId),
    staleTime: 0,
  })
}

/** Les deux écritures rendent le dossier à jour ; la liste, elle, est relue. */
function useFileMutation<T>(mutationFn: (input: T) => Promise<CollectionFile>, message: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (file) => {
      queryClient.setQueryData(receivableKeys.file(file.student_id), file)
      void queryClient.invalidateQueries({ queryKey: receivableKeys.lists })
      toast.success(message)
    },
    onError: (err) => toast.error("Enregistrement impossible", { description: err.message }),
  })
}

export function useAddCollectionEvent(studentId: number) {
  return useFileMutation((input: CollectionEventInput) => receivablesApi.addEvent(studentId, input), "Suivi enregistré")
}

export function useCloseCollectionEvent() {
  return useFileMutation((eventId: number) => receivablesApi.closeEvent(eventId), "Suivi mis à jour")
}
