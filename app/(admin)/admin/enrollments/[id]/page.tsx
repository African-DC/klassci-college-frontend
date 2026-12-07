import { notFound } from "next/navigation"
import { EnrollmentDetailClient } from "@/components/admin/enrollments/EnrollmentDetailClient"

export const metadata = { title: "Détail inscription | KLASSCI" }

export default async function EnrollmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ tab?: string | string[] }>
}) {
  const { id } = await params
  const numId = Number(id)
  if (!Number.isInteger(numId) || numId <= 0) notFound()
  const { tab } = await searchParams
  return <EnrollmentDetailClient key={`${numId}-${tab === "paiements" ? "paiements" : "overview"}`} enrollmentId={numId} initialTab={tab === "paiements" ? "paiements" : "overview"} />
}
