import type { Route } from "next"
import type { SearchResult } from "@/lib/contracts/search"

const PERMISSIONS = {
  student: "admin:students:read",
  class: "admin:classes:read",
  teacher: "admin:teachers:read",
  parent: "admin:parents:read",
  enrollment: "enrollments:read",
  receipt: "payments:read",
  event: "timetable:read",
} as const

export function searchScopes(permissions: readonly string[], types?: readonly SearchResult["type"][]) {
  return Object.entries(PERMISSIONS)
    .filter(([type, permission]) => permissions.includes(permission) && (!types || types.includes(type as SearchResult["type"])))
    .map(([, permission]) => permission)
}

export function normalizedSearch(query: string) {
  return query.trim().replace(/\s+/g, " ")
}

export function canSearch(query: string) {
  return query.length >= 2 && query.length <= 100 && /[\p{L}\p{N}]/u.test(query)
}

export function visibleSearchResults(results: readonly SearchResult[], permissions: readonly string[]) {
  return results.filter(item => permissions.includes(PERMISSIONS[item.type]))
}

// All five destinations exist under app/(admin)/admin/{resource}/[id]/page.tsx.
const DETAIL_RESOURCES = {
  student: "students",
  class: "classes",
  teacher: "teachers",
  parent: "parents",
  enrollment: "enrollments",
} as const

export function searchResultRoute(item: SearchResult): Route {
  // Only a fixed resource and a Zod-validated positive integer enter this path.
  if (item.type === "receipt") return `/admin/payments/${item.id}` as Route
  if (item.type === "event") return "/admin/timetable"
  return `/admin/${DETAIL_RESOURCES[item.type]}/${item.id}` as Route
}

export function isReceiptQuery(query: string): boolean {
  return /^(?:(?:reçu|recu|reçus|recus)\s+|(?:rec|recu)-)/i.test(query.trim())
}

export function isEventQuery(query: string): boolean {
  return /^(?:[eé]v[eé]nements?)(?:\s+|$)/i.test(query.trim())
}
