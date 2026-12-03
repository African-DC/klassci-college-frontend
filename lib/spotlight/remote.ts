import type { Route } from "next"
import type { SearchResult } from "@/lib/contracts/search"

const PERMISSIONS = {
  student: "admin:students:read",
  class: "admin:classes:read",
} as const

export function searchScopes(permissions: readonly string[]) {
  return Object.values(PERMISSIONS).filter(permission => permissions.includes(permission))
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

export function searchResultRoute(item: SearchResult): Route {
  // Routes verified against app/(admin)/admin/{students,classes}/[id]/page.tsx.
  // Next typed routes require an explicit assertion for validated dynamic IDs.
  return (item.type === "student" ? `/admin/students/${item.id}` : `/admin/classes/${item.id}`) as Route
}
