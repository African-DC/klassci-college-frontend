import { describe, expect, it } from "vitest"
import { familyPaymentDetails, FamilyPaymentRawSchema } from "./family-payment"

describe("family funding", () => {
  const payments = FamilyPaymentRawSchema.array().parse([
    { id: 1, amount: "40000", method: "cash", status: "completed" },
    { id: 2, amount: "20000", method: "institutional_funding", status: "completed", funding_organization_name: "Mairie historique" },
    { id: 3, amount: "30000", method: "institutional_funding", status: "pending" },
    { id: 4, amount: "5000", method: "institutional_funding", status: "cancelled" },
    { id: 5, amount: "1000", method: "cash" },
  ])
  it("credits only completed allocations on legacy responses", () => {
    const result = familyPaymentDetails(payments)
    expect(result.paid).toBe(60000)
    expect(result.funding.map(p => p.status)).toEqual(["completed", "pending", "cancelled"])
    expect(result.funding[0].organization).toBe("Mairie historique")
  })
  it("uses the server total even when it is zero", () => {
    expect(familyPaymentDetails(payments, 0).paid).toBe(0)
  })
})
