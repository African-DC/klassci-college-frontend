import type { Route } from "next"
import { spotlightActions } from "./actions"
import { spotlightPages } from "./navigation"

export interface Shortcut {
  id: string
  label: string
  description: string
  href: Route
}

export interface ShortcutPreferences {
  favorites: string[]
  recent: string[]
}

export const MAX_FAVORITES = 8
export const MAX_RECENT = 5
export const emptyPreferences = (): ShortcutPreferences => ({ favorites: [], recent: [] })

export function shortcutCatalog(permissions: readonly string[] | undefined): Shortcut[] {
  if (!permissions) return []
  return [
    ...spotlightActions(permissions, "").map(action => ({
      id: `action:${action.id}`, label: action.label, description: action.description, href: action.href,
    })),
    ...spotlightPages(permissions, "").map(page => ({
      id: `page:${page.href}`, label: page.label, description: page.section, href: page.href,
    })),
  ]
}

// Stored values are never used as URLs. Only the current permitted catalog
// can resolve them. No entity identifiers, queries or labels are saved.
function validIds(value: unknown, catalog: readonly Shortcut[], max: number): string[] {
  if (!Array.isArray(value)) return []
  const allowed = new Set(catalog.map(item => item.id))
  return [...new Set(value.filter((id): id is string => typeof id === "string" && allowed.has(id)))].slice(0, max)
}

export function sanitizePreferences(value: unknown, catalog: readonly Shortcut[]): ShortcutPreferences {
  if (!value || typeof value !== "object") return emptyPreferences()
  const raw = value as Partial<ShortcutPreferences>
  return {
    favorites: validIds(raw.favorites, catalog, MAX_FAVORITES),
    recent: validIds(raw.recent, catalog, MAX_RECENT),
  }
}

export function resolveShortcuts(ids: readonly string[], catalog: readonly Shortcut[]): Shortcut[] {
  const byId = new Map(catalog.map(item => [item.id, item]))
  return ids.flatMap(id => {
    const shortcut = byId.get(id)
    return shortcut ? [shortcut] : []
  })
}

export function changeFavorite(prefs: ShortcutPreferences, id: string, catalog: readonly Shortcut[]): ShortcutPreferences {
  const clean = sanitizePreferences(prefs, catalog)
  if (!catalog.some(item => item.id === id)) return clean
  if (clean.favorites.includes(id)) return { ...clean, favorites: clean.favorites.filter(value => value !== id) }
  if (clean.favorites.length >= MAX_FAVORITES) return clean
  return { ...clean, favorites: [...clean.favorites, id] }
}

export function recordShortcut(prefs: ShortcutPreferences, id: string, catalog: readonly Shortcut[]): ShortcutPreferences {
  const clean = sanitizePreferences(prefs, catalog)
  if (!catalog.some(item => item.id === id)) return clean
  return { ...clean, recent: [id, ...clean.recent.filter(value => value !== id)].slice(0, MAX_RECENT) }
}

export function preferenceKey(tenant: string, account: string, role: string): string | null {
  return tenant && account && role ? `klassci:spotlight:v1:${JSON.stringify([tenant, account, role])}` : null
}
