import { describe, expect, it } from "vitest"
import { filtrerOrganismes, normaliserRecherche, trierOrganismes } from "./payment-funding-view"
import type { FundingSummaryRow } from "@/lib/contracts/payment-funding-summary"

function ligne(id: number, name: string, pending: number, categorie: string | null = null): FundingSummaryRow {
  return {
    funding_organization_id: id,
    name,
    category_name: categorie,
    payment_count: 1,
    total_recorded: 0,
    total_pending: pending,
    total_validated: 0,
    total_rejected: 0,
    total_cancelled: 0,
  }
}

describe("trierOrganismes", () => {
  it("met les montants en attente en tête, puis trie par nom", () => {
    const tries = trierOrganismes([
      ligne(1, "Zèta", 0),
      ligne(2, "Mairie", 50000),
      ligne(3, "Alpha", 0),
      ligne(4, "Fondation", 120000),
    ])
    expect(tries.map((l) => l.name)).toEqual(["Fondation", "Mairie", "Alpha", "Zèta"])
  })

  it("ne modifie pas la liste reçue", () => {
    const source = [ligne(1, "B", 0), ligne(2, "A", 10)]
    trierOrganismes(source)
    expect(source.map((l) => l.name)).toEqual(["B", "A"])
  })
})

describe("filtrerOrganismes", () => {
  const liste = [
    ligne(1, "Éducation nationale", 0, "Public"),
    ligne(2, "Fondation Saint-Augustin", 0, null),
  ]

  it("trouve sans tenir compte des accents ni de la casse", () => {
    expect(filtrerOrganismes(liste, "education").map((l) => l.funding_organization_id)).toEqual([1])
    expect(filtrerOrganismes(liste, "SAINT-AUG").map((l) => l.funding_organization_id)).toEqual([2])
  })

  it("cherche aussi dans la catégorie", () => {
    expect(filtrerOrganismes(liste, "public").map((l) => l.funding_organization_id)).toEqual([1])
  })

  it("rend la liste entière pour une recherche vide", () => {
    expect(filtrerOrganismes(liste, "   ")).toHaveLength(2)
  })

  it("normalise les accents", () => {
    expect(normaliserRecherche("Élève")).toBe("eleve")
  })
})
