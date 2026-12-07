import { z } from "zod"

/**
 * Les montants d'une prise en charge : les colonnes du tableau, et la ligne
 * de total. Les montants passent par `z.coerce.number()` : un montant servi
 * en chaîne par le serveur ne doit pas faire tomber l'écran.
 */
const MontantsSchema = z.object({
  payment_count: z.coerce.number().int(),
  total_recorded: z.coerce.number(),
  total_pending: z.coerce.number(),
  total_validated: z.coerce.number(),
  total_rejected: z.coerce.number(),
  total_cancelled: z.coerce.number(),
})

export const FundingSummaryRowSchema = MontantsSchema.extend({
  funding_organization_id: z.number().int(),
  name: z.string(),
  category_name: z.string().nullable(),
})

/** Récapitulatif par organisme financeur, sur le périmètre du journal. */
export const FundingSummarySchema = z.object({
  organizations: z.array(FundingSummaryRowSchema),
  totals: MontantsSchema,
})

export type FundingSummaryAmounts = z.infer<typeof MontantsSchema>
export type FundingSummaryRow = z.infer<typeof FundingSummaryRowSchema>
export type FundingSummary = z.infer<typeof FundingSummarySchema>
