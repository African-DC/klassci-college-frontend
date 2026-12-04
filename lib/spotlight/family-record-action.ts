import type { Route } from "next"
import type { FamilyRole } from "./family-navigation"

type FamilyRecord = { type: "child" | "evaluation" | "bulletin"; id: number; label: string; subtitle?: string | null }
type Action = { href: Route; label: string }
const actions: Record<FamilyRole, Partial<Record<FamilyRecord["type"], (id: number) => Action>>> = {
  parent: {
    child: id => ({ href: `/parent/children?spotlightChild=${id}` as Route, label: "Ouvrir mon enfant" }),
  },
  student: {
    evaluation: id => ({ href: `/student/grades?spotlightEvaluation=${id}` as Route, label: "Ouvrir mon évaluation" }),
    bulletin: id => ({ href: `/student/bulletins?spotlightBulletin=${id}` as Route, label: "Ouvrir mon bulletin" }),
  },
}

export function familyRecordAction(portal: FamilyRole, record: FamilyRecord): Action | null {
  if (!Number.isSafeInteger(record.id) || record.id <= 0) return null
  return actions[portal][record.type]?.(record.id) ?? null
}
