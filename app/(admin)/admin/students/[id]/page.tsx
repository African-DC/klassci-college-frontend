import { notFound } from "next/navigation"
import { StudentDetailClient } from "@/components/admin/students/StudentDetailClient"

export const metadata = { title: "Fiche élève | KLASSCI" }

export default async function StudentDetailPage({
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
  const initialTab = tab === "documents" ? "documents" : "parcours"
  return <StudentDetailClient key={`${numId}:${initialTab}`} studentId={numId} initialTab={initialTab} />
}
