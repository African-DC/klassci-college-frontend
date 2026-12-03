import type { Metadata } from "next"
import { AttendancePageClient } from "@/components/admin/attendance/AttendancePageClient"

export const metadata: Metadata = {
  title: "Présences — KLASSCI",
  description: "Gestion des présences et pointage par session de cours",
}

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ class_id?: string | string[]; view?: string | string[] }> }) {
  const { class_id, view } = await searchParams
  const id = typeof class_id === "string" && /^\d+$/.test(class_id) ? Number(class_id) : NaN
  const initialClassId = Number.isSafeInteger(id) && id > 0 ? id : undefined
  const absentToday = view === "absences-today"
  return <AttendancePageClient key={`${initialClassId ?? "default"}:${absentToday}`} initialClassId={initialClassId} absentToday={absentToday} />
}
