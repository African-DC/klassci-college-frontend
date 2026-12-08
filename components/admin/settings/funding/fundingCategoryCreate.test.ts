/**
 * Création d'une catégorie depuis le sélecteur : le code dérive du nom, et un
 * conflit 409 relance avec un suffixe, au plus deux fois.
 */

import { describe, expect, it, vi } from "vitest"
import { createCategoryWithCode, CATEGORY_CODE_ATTEMPTS } from "./fundingCategoryCreate"
import type { FundingCategory } from "@/lib/contracts/funding"

const CREE: FundingCategory = {
  id: 7,
  code: "collectivites",
  name: "Collectivités",
  active: true,
  created_at: "2026-12-08T10:00:00",
  updated_at: "2026-12-08T10:00:00",
}

const conflit = { status: 409, message: "Ce code existe déjà dans le catalogue." }

describe("createCategoryWithCode", () => {
  it("crée avec le code dérivé du nom, sans suffixe, nom rogné", async () => {
    const save = vi.fn().mockResolvedValue(CREE)
    const created = await createCategoryWithCode("  Collectivités  ", save)
    expect(created).toBe(CREE)
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenCalledWith({ code: "collectivites", name: "Collectivités" })
  })

  it("retente avec -2 après un 409, puis réussit", async () => {
    const save = vi.fn().mockRejectedValueOnce(conflit).mockResolvedValueOnce(CREE)
    await createCategoryWithCode("Collectivités", save)
    expect(save.mock.calls.map(([input]) => input.code)).toEqual(["collectivites", "collectivites-2"])
  })

  it("retente deux fois au plus, avec -2 puis -3", async () => {
    const save = vi.fn().mockRejectedValueOnce(conflit).mockRejectedValueOnce(conflit).mockResolvedValueOnce(CREE)
    await createCategoryWithCode("Collectivités", save)
    expect(save.mock.calls.map(([input]) => input.code)).toEqual(["collectivites", "collectivites-2", "collectivites-3"])
  })

  it("abandonne après les essais prévus et remonte le 409", async () => {
    const save = vi.fn().mockRejectedValue(conflit)
    await expect(createCategoryWithCode("Collectivités", save)).rejects.toEqual(conflit)
    expect(save).toHaveBeenCalledTimes(CATEGORY_CODE_ATTEMPTS)
  })

  it("ne retente pas une erreur qui n'est pas un conflit", async () => {
    const panne = new Error("Serveur indisponible")
    const save = vi.fn().mockRejectedValue(panne)
    await expect(createCategoryWithCode("Collectivités", save)).rejects.toBe(panne)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it("refuse un nom sans lettre ni chiffre sans appeler le serveur", async () => {
    const save = vi.fn()
    await expect(createCategoryWithCode("???", save)).rejects.toThrow()
    expect(save).not.toHaveBeenCalled()
  })
})
