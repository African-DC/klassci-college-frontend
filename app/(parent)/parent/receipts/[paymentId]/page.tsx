import { notFound } from "next/navigation"
import { FamilyReceiptClient } from "@/components/shared/fees/FamilyReceiptClient"
import { positiveId } from "@/lib/spotlight/route-params"

export const metadata = { title: "Mon reçu | KLASSCI" }

export default async function FamilyReceiptPage({ params }: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await params
  const id = positiveId(paymentId)
  if (id === undefined) notFound()
  return <FamilyReceiptClient role="parent" paymentId={id} backHref="/parent/children" />
}
