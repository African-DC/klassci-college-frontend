import { describe, expect, it } from "vitest"
import { changeFavorite, emptyPreferences, preferenceKey, recordShortcut, resolveShortcuts, sanitizePreferences, shortcutCatalog } from "./preferences"

describe("Spotlight shortcut preferences", () => {
  const catalog = shortcutCatalog(["admin:students:read", "payments:read", "attendance:read", "cash-session:manage"])
  const student = "page:/admin/students"

  it("never resolves arbitrary destinations or a revoked permission", () => {
    const raw = { favorites: [student, "page:/admin/students/99", "https://example.test", student], recent: ["action:cash"] }
    expect(sanitizePreferences(raw, catalog)).toEqual({ favorites: [student], recent: ["action:cash"] })
    expect(sanitizePreferences(raw, shortcutCatalog([]))).toEqual(emptyPreferences())
    expect(resolveShortcuts(raw.favorites, shortcutCatalog([]))).toEqual([])
  })
  it("toggles a permitted shortcut without accepting contextual IDs or queries", () => {
    const pinned = changeFavorite(emptyPreferences(), student, catalog)
    expect(pinned.favorites).toEqual([student])
    expect(changeFavorite(pinned, student, catalog)).toEqual(emptyPreferences())
    expect(changeFavorite(pinned, "action:enroll-student:42", catalog)).toEqual(pinned)
  })
  it("deduplicates recent shortcuts and caps the history", () => {
    let state = emptyPreferences()
    for (const shortcut of catalog) state = recordShortcut(state, shortcut.id, catalog)
    expect(state.recent.length).toBeLessThanOrEqual(5)
    state = recordShortcut(state, student, catalog)
    expect(state.recent[0]).toBe(student)
    expect(state.recent.filter(id => id === student)).toHaveLength(1)
  })
  it("scopes storage to tenant, account and role", () => {
    expect(preferenceKey("a", "1", "admin")).not.toBe(preferenceKey("b", "1", "admin"))
    expect(preferenceKey("a", "1", "admin")).not.toBe(preferenceKey("a", "2", "admin"))
    expect(preferenceKey("a", "1", "admin")).not.toBe(preferenceKey("a", "1", "teacher"))
    expect(preferenceKey("", "1", "admin")).toBeNull()
  })
})
