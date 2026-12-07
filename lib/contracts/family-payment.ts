import { z } from "zod"

export const FamilyPaymentRawSchema = z.object({
  id: z.number().optional(),
  amount: z.coerce.number(),
  method: z.string().optional(),
  status: z.string().optional(),
  funding_organization_name: z.string().nullish(),
})

export const FamilyFundingPaymentSchema = z.object({
  id: z.number().optional(),
  amount: z.number(),
  status: z.string(),
  organization: z.string().nullish(),
})

export type FamilyFundingPayment = z.infer<typeof FamilyFundingPaymentSchema>
type RawPayment = z.infer<typeof FamilyPaymentRawSchema>

/** The server's allocation total is authoritative. Older servers send history only. */
export function familyPaymentDetails(payments: RawPayment[], paidAmount?: number | null) {
  const paid = paidAmount ?? payments
    .filter((payment) => payment.status === "completed")
    .reduce((sum, payment) => sum + payment.amount, 0)
  const funding: FamilyFundingPayment[] = payments
    .filter((payment) => payment.method === "institutional_funding")
    .map((payment) => ({
      id: payment.id,
      amount: payment.amount,
      status: payment.status ?? "unknown",
      organization: payment.funding_organization_name,
    }))
  return { paid, funding }
}
