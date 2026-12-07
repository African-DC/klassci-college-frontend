import { describe, expect, it } from "vitest"
import { FundingSummarySchema } from "./payment-funding-summary"

const LIGNE = {
  funding_organization_id: 3,
  name: "Mairie de Yamoussoukro",
  category_name: "Collectivité",
  payment_count: 2,
  total_recorded: 150000,
  total_pending: 50000,
  total_validated: 100000,
  total_rejected: 0,
  total_cancelled: 0,
}

const TOTAUX = {
  payment_count: 2,
  total_recorded: 150000,
  total_pending: 50000,
  total_validated: 100000,
  total_rejected: 0,
  total_cancelled: 0,
}

describe("Récapitulatif des prises en charge", () => {
  it("lit une réponse conforme au contrat", () => {
    const result = FundingSummarySchema.parse({ organizations: [LIGNE], totals: TOTAUX })
    expect(result.organizations[0].name).toBe("Mairie de Yamoussoukro")
    expect(result.organizations[0].category_name).toBe("Collectivité")
    expect(result.totals.total_validated).toBe(100000)
  })

  it("accepte un organisme sans catégorie", () => {
    const result = FundingSummarySchema.parse({
      organizations: [{ ...LIGNE, category_name: null }],
      totals: TOTAUX,
    })
    expect(result.organizations[0].category_name).toBeNull()
  })

  it("convertit les montants servis en chaîne, sans faire tomber l'écran", () => {
    const result = FundingSummarySchema.parse({
      organizations: [{ ...LIGNE, total_validated: "100000.00", payment_count: "2" }],
      totals: { ...TOTAUX, total_pending: "50000" },
    })
    expect(result.organizations[0].total_validated).toBe(100000)
    expect(result.organizations[0].payment_count).toBe(2)
    expect(result.totals.total_pending).toBe(50000)
  })

  it("refuse un montant qui n'est pas un nombre", () => {
    const result = FundingSummarySchema.safeParse({
      organizations: [{ ...LIGNE, total_recorded: "beaucoup" }],
      totals: TOTAUX,
    })
    expect(result.success).toBe(false)
  })

  it("refuse une réponse sans totaux", () => {
    const result = FundingSummarySchema.safeParse({ organizations: [LIGNE] })
    expect(result.success).toBe(false)
  })

  it("accepte une liste vide quand aucun organisme n'a versé", () => {
    const result = FundingSummarySchema.parse({ organizations: [], totals: { ...TOTAUX, payment_count: 0 } })
    expect(result.organizations).toHaveLength(0)
    expect(result.totals.payment_count).toBe(0)
  })
})
