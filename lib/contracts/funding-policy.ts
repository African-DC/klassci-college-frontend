import { z } from "zod"

// Pas de `.strict()` : un réglage ajouté par le serveur ne doit pas vider l'écran.
// Il n'est pas renvoyé à l'enregistrement, et le serveur garde alors sa valeur.
export const FundingPolicySchema = z.object({
  funding_enabled: z.boolean(),
  funding_validation_required: z.boolean(),
  funding_allow_self_validation: z.boolean(),
}).refine(
  (policy) => policy.funding_validation_required || !policy.funding_allow_self_validation,
  { message: "La dérogation nécessite un circuit de validation.", path: ["funding_allow_self_validation"] },
)

export type FundingPolicy = z.infer<typeof FundingPolicySchema>
