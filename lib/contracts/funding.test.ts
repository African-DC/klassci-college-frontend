import { describe, expect, it } from "vitest"
import { FundingCategoryInputSchema, FundingOrganizationInputSchema, FundingOrganizationPageSchema } from "./funding"

describe("Contrat du catalogue institutionnel", () => {
  it("refuse les codes non stables et les noms vides", () => {
    expect(FundingCategoryInputSchema.safeParse({ code: "mairie espace", name: "Mairie" }).success).toBe(false)
    expect(FundingCategoryInputSchema.safeParse({ code: "mairie", name: " " }).success).toBe(false)
  })
  it("exige une catégorie réelle, sans organisme prédéfini", () => {
    expect(FundingOrganizationInputSchema.safeParse({ code: "partenaire", name: "Nouveau financeur", category_id: 0 }).success).toBe(false)
    expect(FundingOrganizationInputSchema.safeParse({ code: "partenaire", name: "Nouveau financeur", category_id: 51 }).success).toBe(true)
  })
  it("conserve les organismes archivés et leur catégorie dans la page", () => {
    const result = FundingOrganizationPageSchema.parse({
      items: [{ id: 1, code: "mairie", name: "Mairie", category_id: 3, category_name: "Collectivité", active: false, created_at: "2026-12-07", updated_at: "2026-12-07" }],
      total: 1, page: 1, size: 25,
    })
    expect(result.items[0].active).toBe(false)
    expect(result.items[0].category_name).toBe("Collectivité")
  })
})
