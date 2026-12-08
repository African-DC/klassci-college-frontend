"use client"

import { useState } from "react"
import { useDebounce } from "@/lib/hooks/useDebounce"
import { useFundingCategories } from "@/lib/hooks/useFundingCatalog"
import { useScrollSentinel } from "@/lib/hooks/useScrollSentinel"
import { codeFromName } from "./fundingCode"

interface Options {
  open: boolean
  allowAll?: boolean
  creatable?: boolean
}

/** Deux noms qui donnent le même code désignent la même catégorie. */
function sameCategory(a: string, b: string): boolean {
  return codeFromName(a) === codeFromName(b)
}

/**
 * Recherche des catégories du sélecteur. La liste suit le serveur (saisie différée) ;
 * « Créer » n'apparaît qu'une fois la recherche à jour et si aucun nom ne coïncide,
 * actif ou archivé. Un nom archivé est signalé plutôt que recréé sous un suffixe.
 */
export function useFundingCategorySearch({ open, allowAll, creatable }: Options) {
  const [text, setText] = useState("")
  const typed = text.trim()
  const q = useDebounce(typed)
  const query = useFundingCategories({ q, active: allowAll ? undefined : true }, open)
  const archived = useFundingCategories({ q, active: false }, open && Boolean(creatable))
  const rows = query.data?.pages.flatMap((page) => page.items) ?? []
  const archivedRows = archived.data?.pages.flatMap((page) => page.items) ?? []
  // Un échec, ou une page suivante non lue, des noms archivés bloque « Créer » : un doublon sous suffixe serait possible.
  const settled = q === typed && !query.isLoading && !query.isError && !archived.isLoading && !archived.isError && !archived.hasNextPage
  const named = Boolean(creatable) && settled && codeFromName(typed) !== ""
  const activeMatch = rows.some((row) => sameCategory(row.name, typed))
  const archivedName = named && !activeMatch && archivedRows.some((row) => sameCategory(row.name, typed))
  const canCreate = named && !activeMatch && !archivedName
  const more = query.hasNextPage && !query.isFetchingNextPage
  const sentinel = useScrollSentinel({ actif: open && more, onApproche: () => { void query.fetchNextPage() } })
  const emptyMessage = typed
    ? `Aucune catégorie ne correspond à « ${typed} ».`
    : creatable ? "Tapez un nom pour créer une catégorie." : "Aucune catégorie disponible."

  return {
    text,
    setText,
    reset: () => setText(""),
    typed,
    query,
    rows,
    canCreate,
    archivedName,
    showEmpty: settled && rows.length === 0 && !canCreate && !archivedName,
    emptyMessage,
    sentinel,
  }
}

export type CategorySearch = ReturnType<typeof useFundingCategorySearch>
