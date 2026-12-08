"use client"

import { useState } from "react"
import { codeFromName, finalizeFundingCode, isCodeConflict } from "./fundingCode"

function messageOf(err: unknown): string {
  return err instanceof Error && err.message ? err.message : "Enregistrement impossible."
}

interface Options<T extends { code: string }> {
  isNew: boolean
  onSubmit: (data: T) => Promise<void>
  /** Écrit le code dans le formulaire parent. */
  setCode: (code: string) => void
}

/**
 * État commun des fiches du catalogue : le code suit le nom tant qu'on ne l'a pas
 * touché, un conflit de code reste attaché au champ (avec sa proposition), et
 * toute autre erreur reste dans le pied du formulaire.
 */
export function useFundingForm<T extends { code: string }>({ isNew, onSubmit, setCode }: Options<T>) {
  const [codeOpen, setCodeOpen] = useState(false)
  const [codeTouched, setCodeTouched] = useState(!isNew)
  const [taken, setTaken] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  function syncCode(name: string) {
    if (isNew && !codeTouched) {
      setCode(codeFromName(name))
      setTaken(null)
    }
  }

  function changeCode() {
    setTaken(null)
    setCodeTouched(true)
  }

  async function save(values: T) {
    setError(null)
    setTaken(null)
    const payload = { ...values, code: finalizeFundingCode(values.code) }
    try {
      await onSubmit(payload)
    } catch (err) {
      if (isNew && isCodeConflict(err)) {
        setTaken(payload.code)
        setCodeOpen(true)
      } else {
        setError(messageOf(err))
      }
    }
  }

  return { codeOpen, setCodeOpen, taken, error, syncCode, changeCode, save }
}
