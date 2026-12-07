import { ClassDetailClient } from "@/components/admin/classes/ClassDetailClient"

interface ClassDetailPageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<{ tab?: string | string[] }>
}

export default async function ClassDetailPage({ params, searchParams }: ClassDetailPageProps) {
  const { id } = await params
  const { tab } = await searchParams
  const initialTab = tab === "students" || tab === "timetable" ? tab : "overview"
  return <ClassDetailClient key={`${id}:${initialTab}`} classId={Number(id)} initialTab={initialTab} />
}
