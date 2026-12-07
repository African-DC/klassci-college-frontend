"use client"

import { useSession } from "next-auth/react"
import { usePermissions } from "./usePermissions"
import { useListeInfinie } from "./useListeInfinie"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { attendanceApi } from "@/lib/api/attendance"
import type { SessionCreatePayload, SessionUpdatePayload } from "@/lib/api/attendance"
import type { AttendanceHistoryParams } from "@/lib/contracts/attendance"

export const attendanceKeys = {
  all: ["attendance"] as const,
  sessions: ["attendance", "sessions"] as const,
  session: (classId: number, slotId: number, date: string) =>
    ["attendance", "session", classId, slotId, date] as const,
  history: (params: Record<string, unknown>) =>
    ["attendance", "history", params] as const,
  studentHistory: (studentId: number) =>
    ["attendance", "student", studentId] as const,
  classStats: (classId: number) => ["attendance", "class", classId, "stats"] as const,
}

export function useCreateSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: SessionCreatePayload) =>
      attendanceApi.createSession(data),
    onSuccess: (_result, variables) => {
      toast.success("Présences enregistrées")
      queryClient.invalidateQueries({ queryKey: attendanceKeys.sessions })
      queryClient.invalidateQueries({ queryKey: attendanceKeys.classStats(variables.context_id) })
    },
    onError: (err) => {
      toast.error("Erreur", { description: err.message })
    },
  })
}

export function useUpdateSession(sessionId: number, classId?: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: SessionUpdatePayload) =>
      attendanceApi.updateSession(sessionId, data),
    onSuccess: () => {
      toast.success("Présences mises à jour")
      queryClient.invalidateQueries({ queryKey: attendanceKeys.sessions })
      if (classId) {
        queryClient.invalidateQueries({ queryKey: attendanceKeys.classStats(classId) })
      }
    },
    onError: (err) => {
      toast.error("Erreur", { description: err.message })
    },
  })
}

export function useStudentAttendance(studentId?: number, params: { page?: number; size?: number } = {}) {
  return useQuery({
    queryKey: [...attendanceKeys.studentHistory(studentId!), params],
    queryFn: () => attendanceApi.getStudentHistory(studentId!, params),
    enabled: !!studentId,
    staleTime: 1000 * 60 * 5,
  })
}

export function useClassAttendanceStats(classId?: number) {
  return useQuery({
    queryKey: attendanceKeys.classStats(classId!),
    queryFn: () => attendanceApi.getClassStats(classId!),
    enabled: !!classId,
    staleTime: 1000 * 60 * 5,
  })
}

// Backward-compatible aliases — components still import these names
/** @deprecated Use useClassAttendanceStats instead */
export const useAttendanceStats = useClassAttendanceStats

export function useAttendanceSession(classId: number, slotId: number, date: string) {
  return useQuery({
    queryKey: attendanceKeys.session(classId, slotId, date),
    queryFn: () => attendanceApi.getSession(classId, slotId, date),
    enabled: !!classId && !!slotId && !!date,
    staleTime: 1000 * 60 * 5,
  })
}

export function useSaveAttendance(classId: number, slotId: number, date: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { records: { student_id: number; status: string }[] }) =>
      attendanceApi.saveBatch(classId, slotId, date, data.records as Parameters<typeof attendanceApi.saveBatch>[3]),
    onSuccess: () => {
      toast.success("Présences enregistrées")
      queryClient.invalidateQueries({ queryKey: attendanceKeys.session(classId, slotId, date) })
      queryClient.invalidateQueries({ queryKey: attendanceKeys.classStats(classId) })
    },
    onError: (err) => {
      toast.error("Erreur", { description: err.message })
    },
  })
}

function useAttendanceHistoryScope() {
  const { data: session, status } = useSession()
  const { has, isLoading, isFetching } = usePermissions()
  const pending = status === "loading" || isLoading || isFetching
  const enabled = status === "authenticated" && !session?.error && !pending
    && has("attendance:read") && has("admin:students:read")
    && !!session?.tenantId && !!session?.user.id && !!session?.accessToken
  const scope = [session?.tenantId ?? "", session?.user.id ?? "", session?.user.role ?? "", enabled]
  return { enabled, pending, scope, accessToken: session?.accessToken }
}

export function useAttendanceHistory(params: AttendanceHistoryParams) {
  const { enabled, pending, scope, accessToken } = useAttendanceHistoryScope()
  const result = useQuery({
    queryKey: [...attendanceKeys.history(params), ...scope],
    queryFn: () => attendanceApi.getHistory({ ...params }, accessToken),
    enabled,
    gcTime: 0,
    staleTime: 0,
  })
  return { ...result, data: enabled && !result.isError ? result.data : undefined, isLoading: pending || result.isLoading }
}

/** useAttendanceHistory, chargé au fil du défilement. */
export function useInfiniteAttendanceHistory(params: AttendanceHistoryParams) {
  const { enabled, pending, scope, accessToken } = useAttendanceHistoryScope()
  const result = useListeInfinie(
    [...attendanceKeys.history(params), ...scope],
    (page) => attendanceApi.getHistory({ ...params, page }, accessToken),
    { enabled, staleTime: 0 },
  )
  return { ...result, data: enabled && !result.isError ? result.data : undefined, isLoading: pending || result.isLoading, forbidden: !enabled && !pending }
}
