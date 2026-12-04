import type { Route } from "next"
import type { FamilyRole } from "./family-navigation"

type FamilyRecord = { type: "child" | "evaluation" | "bulletin" | "child_bulletin" | "certificate" | "attendance_certificate" | "receipt"; id: number; label: string; subtitle?: string | null; child_id?: number | null }
type Action = { href: Route; label: string }
const actions: Record<FamilyRole, Partial<Record<FamilyRecord["type"], (id: number, childId?: number | null) => Action | null>>> = {
  parent: {
    receipt: id => ({ href: `/parent/receipts/${id}` as Route, label: "Consulter le versement" }),
    child: id => ({ href: `/parent/children?spotlightChild=${id}` as Route, label: "Ouvrir mon enfant" }),
    child_bulletin: (_id, childId) => childId && Number.isSafeInteger(childId) && childId > 0
      ? { href: `/parent/children/${childId}/bulletins` as Route, label: "Ouvrir les bulletins de mon enfant" }
      : null,
    certificate: id => ({ href: `/parent/children/${id}/documents` as Route, label: "Ouvrir les documents de mon enfant" }),
    attendance_certificate: id => ({ href: `/parent/children/${id}/documents` as Route, label: "Ouvrir les documents de mon enfant" }),
  },
  student: {
    receipt: id => ({ href: `/student/receipts/${id}` as Route, label: "Consulter mon versement" }),
    evaluation: id => ({ href: `/student/grades?spotlightEvaluation=${id}` as Route, label: "Ouvrir mon évaluation" }),
    bulletin: id => ({ href: `/student/bulletins?spotlightBulletin=${id}` as Route, label: "Ouvrir mon bulletin" }),
  },
}

export function familyRecordAction(portal: FamilyRole, record: FamilyRecord): Action | null {
  if (!Number.isSafeInteger(record.id) || record.id <= 0) return null
  return actions[portal][record.type]?.(record.id, record.child_id) ?? null
}
