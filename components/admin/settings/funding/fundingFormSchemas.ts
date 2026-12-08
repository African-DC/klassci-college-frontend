import { z } from "zod"
import { FundingCategoryInputSchema, FundingOrganizationInputSchema } from "@/lib/contracts/funding"

// Le code arrive déjà normalisé à la saisie : seuls le vide et la longueur restent à signaler.
// L'absence de catégorie a son propre message, au lieu du « nombre supérieur à 0 » par défaut.
export const fundingCodeField = z.string().trim()
  .min(1, "Saisissez un code.")
  .max(64, "Le code ne dépasse pas 64 caractères.")
  .regex(/^[a-z0-9][a-z0-9_-]*$/, "Le code commence par une lettre ou un chiffre.")

export const categoryFormSchema = FundingCategoryInputSchema.extend({ code: fundingCodeField })

export const organizationFormSchema = FundingOrganizationInputSchema.extend({
  code: fundingCodeField,
  category_id: z.number({ invalid_type_error: "Choisissez une catégorie." })
    .int()
    .positive("Choisissez une catégorie."),
})
