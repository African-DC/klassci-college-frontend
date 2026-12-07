"use client"

import { useEffect, useState } from "react"
import { emptyPreferences, sanitizePreferences, type Shortcut, type ShortcutPreferences } from "@/lib/spotlight/preferences"

export function useSpotlightPreferences(key: string | null, catalog: readonly Shortcut[], ready: boolean) {
  const [loaded, setLoaded] = useState<{ key: string; raw: unknown } | null>(null)
  useEffect(() => {
    if (!key) return
    try {
      const raw = sessionStorage.getItem(key)
      setLoaded({ key, raw: raw && raw.length <= 4096 ? JSON.parse(raw) : null })
    } catch {
      setLoaded({ key, raw: null })
    }
  }, [key])

  const prefs = ready && key && loaded?.key === key
    ? sanitizePreferences(loaded.raw, catalog) : emptyPreferences()
  const writable = ready && !!key && loaded?.key === key
  function update(change: (current: ShortcutPreferences) => ShortcutPreferences) {
    if (!key || !writable) return
    const next = sanitizePreferences(change(prefs), catalog)
    setLoaded({ key, raw: next })
    try {
      if (next.favorites.length || next.recent.length) sessionStorage.setItem(key, JSON.stringify(next))
      else sessionStorage.removeItem(key)
    } catch {
      // Storage may be disabled; preferences still work in memory.
    }
  }
  return { prefs, update, writable }
}
