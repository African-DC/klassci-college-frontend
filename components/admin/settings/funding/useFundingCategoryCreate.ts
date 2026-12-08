"use client"

import { useState } from "react"
import { toast } from "sonner"
import { useFundingMutations } from "@/lib/hooks/useFundingCatalog"
import { isCodeConflict } from "./fundingCode"
import { createCategoryWithCode } from "./fundingCategoryCreate"

function creationMessage(err: unknown): string {
  if (isCodeConflict(err)) return "Ce code existe déjà dans le catalogue. Essayez un autre nom."
  return "La catégorie n’a pas pu être créée. Réessayez."
}

/** Création d'une catégorie depuis le sélecteur ; `onCreated` la reçoit une fois enregistrée. */
export function useFundingCategoryCreate(typed: string, onCreated: (id: number, name: string) => void) {
  const { saveCategory } = useFundingMutations()
  const [error, setError] = useState<string | null>(null)

  async function create() {
    if (saveCategory.isPending) return
    setError(null)
    try {
      const created = await createCategoryWithCode(typed, (input) => saveCategory.mutateAsync({ data: input }))
      toast.success(`Catégorie « ${created.name} » créée`)
      onCreated(created.id, created.name)
    } catch (err) {
      setError(creationMessage(err))
    }
  }

  return { creating: saveCategory.isPending, error, create, clearError: () => setError(null) }
}
