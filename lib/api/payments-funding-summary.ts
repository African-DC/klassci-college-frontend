import { apiFetch, safeValidate } from "./client"
import { FundingSummarySchema, type FundingSummary } from "@/lib/contracts/payment-funding-summary"
import type { PaymentListParams } from "@/lib/contracts/payment"

export const paymentFundingSummaryApi = {
  /**
   * Les prises en charge par organisme, aux mêmes critères que la liste du
   * journal. Le cloisonnement est appliqué par le serveur : un caissier ne
   * reçoit que les versements de sa caisse.
   */
  get: async (
    academicYearId: number | undefined,
    filtres: PaymentListParams = {},
  ): Promise<FundingSummary> => {
    const p = new URLSearchParams()
    if (academicYearId) p.set("academic_year_id", String(academicYearId))
    for (const [cle, valeur] of Object.entries(filtres)) {
      if (cle === "page" || cle === "size") continue
      if (valeur !== undefined && valeur !== null && valeur !== "") p.set(cle, String(valeur))
    }
    const query = p.toString() ? `?${p.toString()}` : ""
    const json = await apiFetch<unknown>(`/payments/funding-summary${query}`)
    return safeValidate(FundingSummarySchema, json, "GET /payments/funding-summary")
  },
}
