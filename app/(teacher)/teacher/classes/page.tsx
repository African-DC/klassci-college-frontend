import { TeacherClassesClient } from "@/components/teacher/TeacherClassesClient"

export const metadata = { title: "Mes classes | KLASSCI" }

export default async function TeacherClassesPage({ searchParams }: { searchParams: Promise<{ spotlightClass?: string }> }) {
  const { spotlightClass } = await searchParams
  const id = /^[1-9]\d*$/.test(spotlightClass ?? "") ? Number(spotlightClass) : undefined
  return <TeacherClassesClient key={spotlightClass ?? "all"} spotlightClassId={Number.isSafeInteger(id) ? id : undefined} />
}
