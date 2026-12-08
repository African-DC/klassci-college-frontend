"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { remindersApi } from "@/lib/api/reminders"
import type { ReminderFilters } from "@/lib/contracts/reminder"

const keys = {
  all: ["reminders"] as const,
  policy: ["reminders", "policy"] as const,
  preview: (filters: ReminderFilters) => ["reminders", "preview", filters] as const,
  list: (studentId?: number) => ["reminders", "list", studentId ?? "all"] as const,
}

export function useReminderPolicy(enabled: boolean) {
  return useQuery({ queryKey: keys.policy, queryFn: remindersApi.policy, enabled })
}

/** Jamais servi depuis le cache : on ne relance pas sur une liste d'hier. */
export function useReminderPreview(filters: ReminderFilters) {
  return useQuery({ queryKey: keys.preview(filters), queryFn: () => remindersApi.preview(filters), staleTime: 0, gcTime: 0 })
}

export function useReminderList(studentId?: number) {
  return useQuery({ queryKey: keys.list(studentId), queryFn: () => remindersApi.list(studentId), staleTime: 0 })
}

export function useQueueReminders() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: remindersApi.queue,
    onSuccess: ({ students, messages }) => {
      void queryClient.invalidateQueries({ queryKey: keys.all })
      if (messages === 0) toast.info("Aucune relance à envoyer", { description: "La situation a changé entre-temps." })
      else toast.success(`${messages} message(s) en file pour ${students} élève(s)`)
    },
    onError: (err) => toast.error("Relances non envoyées", { description: err.message }),
  })
}

export function useUpdateReminderPolicy() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: remindersApi.updatePolicy,
    onSuccess: (policy) => {
      queryClient.setQueryData(keys.policy, policy)
      toast.success("Réglages des relances enregistrés")
    },
    onError: (err) => toast.error("Enregistrement impossible", { description: err.message }),
  })
}
