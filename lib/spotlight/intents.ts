import type { Route } from "next"
import type { SearchResult } from "@/lib/contracts/search"
import { normalizeText } from "@/lib/utils/list-search"

type IntentKind = "students" | "timetable" | "attendance" | "grades" | "balances"
export type SpotlightIntent = {
  kind: IntentKind
  classQuery?: string
  todo?: boolean
  absentToday?: boolean
}

const LEVEL = "(?:6(?:eme|e)|5(?:eme|e)|4(?:eme|e)|3(?:eme|e)|2(?:nde|de|eme|e)|1(?:ere|re|e)|tle|terminale|sixieme|cinquieme|quatrieme|troisieme|seconde|premiere)"
// Require a section to avoid silently opening an arbitrary class for a level.
const CLASS = new RegExp(`^${LEVEL}\\s*[a-z]?[0-9]{1,3}$|^${LEVEL}\\s*[a-z](?:\\s*[0-9]{1,3})?$`)
const CLASS_RULES: { kind: IntentKind; prefix: RegExp; todo?: boolean }[] = [
  { kind: "students", prefix: /^eleves (?:de (?:la )?)?/ },
  { kind: "timetable", prefix: /^(?:emploi du temps|edt) (?:de (?:la )?)?/ },
  { kind: "attendance", prefix: /^(?:presences|appel) (?:de (?:la )?)?/ },
  { kind: "grades", prefix: /^notes a saisir (?:en |de (?:la )?)?/, todo: true },
  { kind: "balances", prefix: /^(?:impayes|soldes) (?:de (?:la )?)?/ },
]

export function parseIntent(query: string): SpotlightIntent | null {
  const q = normalizeText(query).replace(/[’']/g, " ").replace(/\s+/g, " ")
  if (q === "absents aujourd hui" || q === "absences aujourd hui") return { kind: "attendance", absentToday: true }
  if (q === "notes a saisir") return { kind: "grades", todo: true }
  for (const rule of CLASS_RULES) {
    const prefix = q.match(rule.prefix)
    if (!prefix) continue
    const classQuery = q.slice(prefix[0].length).trim()
    if (CLASS.test(classQuery)) return { kind: rule.kind, classQuery, ...(rule.todo ? { todo: true } : {}) }
  }
  return null
}

const REQUIRED: Record<IntentKind, readonly string[]> = {
  students: ["admin:classes:read", "admin:students:read", "timetable:read"],
  timetable: ["admin:classes:read", "timetable:read"],
  attendance: ["attendance:read"],
  grades: ["grades:read", "grades:write"],
  balances: ["payments:read", "payments:read:all"],
}

export function canUseIntent(intent: SpotlightIntent, permissions: readonly string[]): boolean {
  return REQUIRED[intent.kind].every(p => permissions.includes(p))
    && (!intent.absentToday || permissions.includes("admin:students:read"))
    && (!intent.classQuery || permissions.includes("admin:classes:read"))
    && (!(intent.classQuery && intent.kind === "attendance") || permissions.includes("timetable:read"))
}

export function intentLabel(intent: SpotlightIntent): string {
  switch (intent.kind) {
    case "students": return "Élèves de la classe"
    case "timetable": return "Emploi du temps de la classe"
    case "attendance": return intent.absentToday ? "Absences enregistrées aujourd’hui" : "Présences de la classe"
    case "grades": return "Évaluations à saisir"
    case "balances": return "Soldes par catégorie de la classe"
  }
}

// Only IDs returned by the authorized class provider may resolve a class intent.
// Navigation is read-only; no mutation or arbitrary URL from the query.
export function intentRoute(intent: SpotlightIntent, permissions: readonly string[], item?: SearchResult): Route | null {
  if (!canUseIntent(intent, permissions)) return null
  if (!intent.classQuery) {
    if (intent.kind === "attendance" && intent.absentToday) return "/admin/attendance?view=absences-today" as Route
    if (intent.kind === "grades" && intent.todo) return "/admin/grades?tab=todo" as Route
    return null
  }
  if (item?.type !== "class" || !Number.isSafeInteger(item.id) || item.id <= 0) return null
  const id = item.id
  switch (intent.kind) {
    case "students": return `/admin/classes/${id}?tab=students` as Route
    case "timetable": return `/admin/classes/${id}?tab=timetable` as Route
    case "attendance": return `/admin/attendance?class_id=${id}` as Route
    case "grades": return `/admin/grades?class_id=${id}&tab=todo` as Route
    case "balances": return `/admin/payments/soldes?classe=${id}&etat=impayes` as Route
  }
}
