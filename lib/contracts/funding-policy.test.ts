import { describe, expect, it } from "vitest"
import { FundingPolicySchema } from "./funding-policy"

describe("Politique de validation institutionnelle", () => {
  it("refuse une dérogation sans validation obligatoire", () => {
    expect(FundingPolicySchema.safeParse({
      funding_enabled: false,
      funding_validation_required: false,
      funding_allow_self_validation: true,
    }).success).toBe(false)
  })
  it("exige les deux réglages explicites", () => {
    expect(FundingPolicySchema.safeParse({ funding_validation_required: true }).success).toBe(false)
    expect(FundingPolicySchema.safeParse({
      funding_enabled: false,
      funding_validation_required: true,
      funding_allow_self_validation: false,
    }).success).toBe(true)
  })
  it("ignore un réglage que cet écran ne connaît pas encore", () => {
    const known = { funding_enabled: false, funding_validation_required: true, funding_allow_self_validation: false }
    expect(FundingPolicySchema.parse({ ...known, funding_surplus_policy: "refuser" })).toEqual(known)
  })
})
