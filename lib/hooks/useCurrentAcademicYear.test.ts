/**
 * Une année demandée par l'adresse n'est servie que si elle existe.
 *
 * La liste des années est fixée ici : le test porte sur la résolution, pas sur
 * le réseau.
 */

import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const liste = vi.hoisted(() => ({
  donnees: undefined as { items: { id: number; name: string; is_current: boolean }[] } | undefined,
  isLoading: true,
}))

vi.mock("./useAcademicYears", () => ({
  useAcademicYears: () => ({ data: liste.donnees, isLoading: liste.isLoading }),
}))

import { resoudreAnnee, useCurrentAcademicYearId } from "./useCurrentAcademicYear"

const ANNEES = [
  { id: 3, name: "2024-2025", is_current: false },
  { id: 4, name: "2025-2026", is_current: true },
  { id: 5, name: "2026-2027", is_current: false },
]

beforeEach(() => {
  liste.donnees = undefined
  liste.isLoading = true
})

describe("resoudreAnnee", () => {
  it("sans choix, sert l'année courante, puis la première si rien n'est marqué", () => {
    expect(resoudreAnnee(undefined, ANNEES)).toBe(4)
    expect(resoudreAnnee(undefined, ANNEES.map((a) => ({ ...a, is_current: false })))).toBe(3)
    expect(resoudreAnnee(undefined, undefined)).toBeUndefined()
  })

  it("ne sert jamais un choix tant que la liste n'est pas connue", () => {
    expect(resoudreAnnee(3, undefined)).toBeUndefined()
  })

  it("sert un choix présent dans la liste, même s'il n'est pas la courante", () => {
    expect(resoudreAnnee(3, ANNEES)).toBe(3)
  })

  it("ne remplace jamais un choix absent par une autre année, et ne le sert pas", () => {
    expect(resoudreAnnee(999, ANNEES)).toBeUndefined()
    expect(resoudreAnnee(999, [])).toBeUndefined()
  })
})

describe("useCurrentAcademicYearId, journal vérifié", () => {
  const VERIFIEE = { verifiee: true }

  it("ne sert pas l'année demandée pendant le chargement de la liste", () => {
    const { result } = renderHook(() => useCurrentAcademicYearId(3, VERIFIEE))
    expect(result.current.academicYearId).toBeUndefined()
    expect(result.current.anneeInconnue).toBe(false)
  })

  it("sert l'année demandée une fois qu'elle est vérifiée dans la liste", () => {
    liste.donnees = { items: ANNEES }
    liste.isLoading = false
    const { result } = renderHook(() => useCurrentAcademicYearId(3, VERIFIEE))
    expect(result.current.academicYearId).toBe(3)
    expect(result.current.anneeInconnue).toBe(false)
  })

  it("signale une année absente de la liste, sans la servir ni la remplacer", () => {
    liste.donnees = { items: ANNEES }
    liste.isLoading = false
    const { result } = renderHook(() => useCurrentAcademicYearId(999, VERIFIEE))
    expect(result.current.academicYearId).toBeUndefined()
    expect(result.current.anneeInconnue).toBe(true)
  })

  it("garde le comportement des écrans sans choix : l'année courante, sans signalement", () => {
    liste.donnees = { items: ANNEES }
    liste.isLoading = false
    const { result } = renderHook(() => useCurrentAcademicYearId(undefined, VERIFIEE))
    expect(result.current.academicYearId).toBe(4)
    expect(result.current.anneeInconnue).toBe(false)
  })
})

describe("useCurrentAcademicYearId, autres écrans inchangés", () => {
  it("sert le choix tel quel, comme avant, même absent de la liste", () => {
    liste.donnees = { items: ANNEES }
    liste.isLoading = false
    const { result } = renderHook(() => useCurrentAcademicYearId(999))
    expect(result.current.academicYearId).toBe(999)
  })

  it("sert le choix tel quel pendant le chargement, comme avant", () => {
    const { result } = renderHook(() => useCurrentAcademicYearId(3))
    expect(result.current.academicYearId).toBe(3)
  })

  it("sans choix, sert l'année courante, comme avant", () => {
    liste.donnees = { items: ANNEES }
    liste.isLoading = false
    const { result } = renderHook(() => useCurrentAcademicYearId())
    expect(result.current.academicYearId).toBe(4)
  })
})
