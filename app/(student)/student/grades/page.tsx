import type { Metadata } from "next"
import { StudentGradesClient } from "@/components/student/StudentGradesClient"

export const metadata: Metadata = {
  title: "Mes notes — KLASSCI",
  description: "Notes par matière et trimestre",
}

export default async function StudentGradesPage({ searchParams }: { searchParams: Promise<{ spotlightEvaluation?: string }> }) {
  const { spotlightEvaluation } = await searchParams
  const id = /^[1-9]\d*$/.test(spotlightEvaluation ?? "") ? Number(spotlightEvaluation) : undefined
  return <StudentGradesClient key={spotlightEvaluation ?? "all"} spotlightEvaluationId={Number.isSafeInteger(id) ? id : undefined} />
}
