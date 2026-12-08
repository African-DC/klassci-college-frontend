import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { AgingPageClient } from "@/components/admin/receivables/AgingPageClient"

export const metadata = { title: "Balance âgée | KLASSCI" }

/** Les filtres vivent dans l'adresse : `useSearchParams` exige cette frontière au build. */
export default function ReceivablesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-72 w-full rounded-2xl" />}>
      <AgingPageClient />
    </Suspense>
  )
}
