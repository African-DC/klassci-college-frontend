import { positiveId } from "@/lib/spotlight/route-params"
import { GradesSupervisor } from "@/components/admin/grades/GradesSupervisor"

export const metadata = { title: "Notes — Supervision | KLASSCI" }

export default async function GradesAdminPage({ searchParams }: { searchParams: Promise<{ class_id?: string | string[]; tab?: string | string[] }> }) {
  const { class_id, tab } = await searchParams
  const initialClassId = positiveId(class_id)
  const initialTab = tab === "todo" ? "todo" : "all"
  // Le hero (titre + KPIs) est rendu dans GradesSupervisor pour cohérence
  // visuelle avec les autres pages admin (Premium hero pattern).
  return <GradesSupervisor key={`${initialClassId ?? 0}:${initialTab}`} initialClassId={initialClassId} initialTab={initialTab} />
}
