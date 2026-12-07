import { TeacherEvaluationsList } from "@/components/teacher/grades/TeacherEvaluationsList"

export const metadata = { title: "Mes évaluations | KLASSCI" }

export default async function TeacherGradesPage({ searchParams }: { searchParams: Promise<{ spotlightEvaluation?: string }> }) {
  const { spotlightEvaluation } = await searchParams
  const id = /^[1-9]\d*$/.test(spotlightEvaluation ?? "") ? Number(spotlightEvaluation) : undefined
  return <TeacherEvaluationsList key={spotlightEvaluation ?? "all"} spotlightEvaluationId={Number.isSafeInteger(id) ? id : undefined} />
}
