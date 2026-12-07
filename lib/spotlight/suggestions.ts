import type { Route } from "next"
import type { Shortcut } from "./preferences"

type Suggestion = Shortcut & { required: readonly string[]; module: string }

const SUGGESTIONS: readonly Suggestion[] = [
  { id: "suggest:enrollment-review", label: "Dossiers d’inscription à traiter", description: "Ouvrir la file À valider", href: "/admin/enrollments?status=a_valider" as Route, required: ["enrollments:read", "enrollments:validate"], module: "/admin/enrollments" },
  { id: "suggest:grades-todo", label: "Évaluations à compléter", description: "Choisir une classe dans le filtre À saisir", href: "/admin/grades?tab=todo" as Route, required: ["grades:read", "grades:write", "admin:students:read"], module: "/admin/grades" },
  { id: "suggest:attendance-today", label: "Vérifier les absences du jour", description: "Consulter les absences enregistrées aujourd’hui", href: "/admin/attendance?view=absences-today" as Route, required: ["attendance:read", "admin:students:read"], module: "/admin/attendance" },
  { id: "suggest:balances", label: "Suivre le recouvrement", description: "Consulter les impayés par catégorie", href: "/admin/payments/soldes?etat=impayes" as Route, required: ["payments:read", "payments:read:all"], module: "/admin/payments" },
]

// Local shortcuts, not a claim that pending tasks exist. No data or network
// calls, no role-name assumptions and no persisted entity IDs.
export function spotlightSuggestions(permissions: readonly string[] | undefined, pathname: string, query: string): Shortcut[] {
  if (!permissions || query.trim()) return []
  const permitted = SUGGESTIONS.filter(item => item.required.every(permission => permissions.includes(permission)))
  const current = (item: Suggestion) => pathname === item.module || pathname.startsWith(item.module + "/")
  return [...permitted.filter(current), ...permitted.filter(item => !current(item))]
    .slice(0, 4).map(({ id, label, description, href }) => ({ id, label, description, href }))
}

export function reviewCountLabel(count: number): string {
  return `${count.toLocaleString("fr-FR")} dossier${count === 1 ? "" : "s"} actif${count === 1 ? "" : "s"} · année courante`
}

export function absenceCountLabel(count: number): string {
  return `${count.toLocaleString("fr-FR")} absence${count === 1 ? "" : "s"} enregistrée${count === 1 ? "" : "s"} aujourd’hui`
}

export function pendingEvaluationCountLabel(count: number): string {
  return `${count.toLocaleString("fr-FR")} évaluation${count === 1 ? "" : "s"} avec notes en attente · année courante`
}

export function unpaidFeeLineCountLabel(count: number): string {
  return `${count.toLocaleString("fr-FR")} ligne${count === 1 ? "" : "s"} de frais impayée${count === 1 ? "" : "s"} · année courante`
}
