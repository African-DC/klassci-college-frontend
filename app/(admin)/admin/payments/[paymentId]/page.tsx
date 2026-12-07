import { notFound } from "next/navigation"
import { SpotlightReceiptClient } from "@/components/admin/payments/SpotlightReceiptClient"
import { positiveId } from "@/lib/spotlight/route-params"

export const metadata = { title: "Reçu de versement | KLASSCI" }

export default async function SpotlightReceiptPage({ params }: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await params
  const id = positiveId(paymentId)
  if (id === undefined) notFound()
  return <SpotlightReceiptClient paymentId={id} />
}
