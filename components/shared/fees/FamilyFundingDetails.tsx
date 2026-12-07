import type { FamilyFundingPayment } from "@/lib/contracts/family-payment"

const LABELS: Record<string, string> = {
  completed: "Payé par prise en charge",
  pending: "Prise en charge en attente",
  cancelled: "Prise en charge annulée",
  refunded: "Prise en charge remboursée",
  failed: "Prise en charge échouée",
}

export function FamilyFundingDetails({ payments }: { payments: FamilyFundingPayment[] }) {
  if (!payments.length) return null
  return (
    <ul className="mt-2 space-y-1 text-xs font-normal text-muted-foreground">
      {payments.map((payment, index) => (
        <li key={payment.id ?? index} className="whitespace-normal break-words">
          <span className={payment.status === "completed" ? "text-emerald-600 dark:text-emerald-400" : undefined}>
            {LABELS[payment.status] ?? "Prise en charge — statut non confirmé"}
          </span>
          {payment.organization ? ` · ${payment.organization}` : ""}
          {" · "}{payment.amount.toLocaleString("fr-FR")} FCFA
        </li>
      ))}
    </ul>
  )
}
