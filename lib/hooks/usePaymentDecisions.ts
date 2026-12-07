"use client"

import { useState } from "react"
import { usePermissions } from "@/lib/hooks/usePermissions"
import { useCancelPayment, useFundingDecision, useValidatePayment } from "@/lib/hooks/usePayments"
import type { PaymentConfirmAction } from "@/components/admin/payments/PaymentConfirmDialog"

/**
 * Valider, annuler, rejeter une prise en charge : les décisions du journal.
 *
 * Une décision n'est jamais appliquée sans confirmation : `confirmAction` dit
 * ce qui attend la réponse, et `handleConfirmAction` porte le motif saisi. Le
 * rejet d'une prise en charge passe par sa propre mutation, qui exige les
 * droits de financement.
 */
export function usePaymentDecisions() {
  const { has } = usePermissions()
  const fundingDecision = useFundingDecision()
  const { mutate: validatePayment, isPending: validating } = useValidatePayment()
  const { mutate: cancelPayment, isPending: cancelling } = useCancelPayment()
  const [confirmAction, setConfirmAction] = useState<PaymentConfirmAction | null>(null)

  function handleConfirmAction(reason: string) {
    if (!confirmAction) return
    const onSuccess = () => setConfirmAction(null)
    if (confirmAction.payment.method === "institutional_funding" && confirmAction.payment.status === "pending") {
      fundingDecision.mutate({ id: confirmAction.payment.id, decision: confirmAction.type === "validate" ? "validate" : "reject", reason }, { onSuccess })
    } else if (confirmAction.type === "validate") {
      validatePayment(confirmAction.payment.id, { onSuccess })
    } else {
      cancelPayment({ id: confirmAction.payment.id, reason }, { onSuccess })
    }
  }

  return {
    canCheckFunding: has("funding:validate"),
    confirmAction,
    setConfirmAction,
    handleConfirmAction,
    busy: validating || cancelling || fundingDecision.isPending,
  }
}
