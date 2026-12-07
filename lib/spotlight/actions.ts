import type { Route } from "next"
import type { SearchResult } from "@/lib/contracts/search"
import { matchesSearch } from "@/lib/utils/list-search"

export interface SpotlightAction {
  id: string
  label: string
  description: string
  href: Route
}

type ActionDefinition = SpotlightAction & { allOf: readonly string[]; aliases: string }

const ACTIONS: readonly ActionDefinition[] = [
  { id: "enroll", label: "Nouvelle inscription", description: "Ouvrir le formulaire d’inscription", href: "/admin/enrollments?action=create" as Route, allOf: ["enrollments:read", "enrollments:create"], aliases: "inscrire réinscrire élève inscription" },
  { id: "cash", label: "Ouvrir ma caisse", description: "Accéder au guichet et à ses opérations", href: "/admin/cash" as Route, allOf: ["cash-session:manage"], aliases: "encaisser paiement versement caisse" },
  { id: "grades", label: "Accéder aux évaluations et saisies", description: "Choisir une classe et une évaluation", href: "/admin/grades", allOf: ["grades:read", "grades:write"], aliases: "saisir notes note évaluation dictée" },
  { id: "attendance", label: "Accéder au pointage", description: "Choisir une classe et un créneau", href: "/admin/attendance", allOf: ["attendance:read"], aliases: "appel absences présence pointage" },
  { id: "reports", label: "Consulter les bulletins", description: "Ouvrir les bulletins scolaires", href: "/admin/reports", allOf: ["reports:read"], aliases: "bulletin relevé résultats notes" },
  { id: "payments", label: "Consulter le journal des versements", description: "Accéder aux versements autorisés", href: "/admin/payments", allOf: ["payments:read"], aliases: "paiement versements reçu journal" },
]

function allowed(permissions: readonly string[], required: readonly string[]) {
  return required.every(permission => permissions.includes(permission))
}

export function spotlightActions(permissions: readonly string[] | undefined, query: string): SpotlightAction[] {
  if (!permissions) return []
  return ACTIONS.filter(action => allowed(permissions, action.allOf)
    && matchesSearch([action.label, action.description, action.aliases], query))
    .map(({ id, label, description, href }) => ({ id, label, description, href }))
}

export function contextualActions(item: Pick<SearchResult, "type" | "id">, permissions: readonly string[]): SpotlightAction[] {
  if (!Number.isSafeInteger(item.id) || item.id <= 0) return []
  const id = item.id
  if (item.type === "student") {
    const actions: SpotlightAction[] = []
    if (allowed(permissions, ["admin:students:read", "enrollments:read", "enrollments:create"])) {
      actions.push({ id: "enroll-student", label: "Inscrire / réinscrire cet élève", description: "Élève présélectionné dans le formulaire existant", href: `/admin/enrollments?action=create&student_id=${id}` as Route })
    }
    // Navigation only: the existing document screen rechecks release and access.
    if (permissions.includes("admin:students:read") && ["documents:certificate", "documents:attendance", "documents:school-file-request"].some(permission => permissions.includes(permission))) {
      actions.push({ id: "student-documents", label: "Consulter les documents de cet élève", description: "Ouvrir les documents autorisés de la fiche", href: `/admin/students/${id}?tab=documents` as Route })
    }
    return actions
  }
  if (item.type === "class" && allowed(permissions, ["admin:classes:read", "attendance:read", "timetable:read"])) {
    return [{ id: "attendance-class", label: "Présences de cette classe", description: "Choisir la date et le créneau", href: `/admin/attendance?class_id=${id}` as Route }]
  }
  if (item.type === "enrollment" && allowed(permissions, ["enrollments:read", "payments:read"])) {
    return [{ id: "enrollment-payments", label: "Consulter les paiements", description: "Ouvrir l’onglet paiements de cette inscription", href: `/admin/enrollments/${id}?tab=paiements` as Route }]
  }
  return []
}
