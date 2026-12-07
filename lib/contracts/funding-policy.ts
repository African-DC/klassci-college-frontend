import { z } from "zod"

export const FundingPolicySchema = z.object({
  funding_enabled: z.boolean(),
  funding_validation_required: z.boolean(),
  funding_allow_self_validation: z.boolean(),
}).strict().refine(
  (policy) => policy.funding_validation_required || !policy.funding_allow_self_validation,
  { message: "La dérogation nécessite un circuit de validation.", path: ["funding_allow_self_validation"] },
)

export type FundingPolicy = z.infer<typeof FundingPolicySchema>
