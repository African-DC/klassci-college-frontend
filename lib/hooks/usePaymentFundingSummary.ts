"use client"

import { useQuery } from "@tanstack/react-query"
import { paymentKeys } from "@/lib/hooks/usePayments"
import { paymentFundingSummaryApi } from "@/lib/api/payments-funding-summary"
import type { PaymentListParams } from "@/lib/contracts/payment"

/**
 * Les prises en charge par organisme, sur le périmètre du journal.
 *
 * La clé vit sous `paymentKeys.all` : les mutations qui valident, rejettent,
 * annulent, enregistrent ou réaffectent un versement invalident déjà ce
 * préfixe, donc ce tableau se met à jour sans rien ajouter à ces hooks.
 */
export function usePaymentFundingSummary(
  academicYearId: number | undefined,
  filtres: PaymentListParams,
  enabled: boolean,
) {
  return useQuery({
    queryKey: paymentKeys.fundingSummary(academicYearId, filtres),
    queryFn: () => paymentFundingSummaryApi.get(academicYearId, filtres),
    enabled,
    staleTime: 1000 * 60 * 5,
  })
}
