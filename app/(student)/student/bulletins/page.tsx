import type { Metadata } from "next"
import { StudentBulletinsClient } from "@/components/student/StudentBulletinsClient"

export const metadata: Metadata = {
  title: "Mes bulletins — KLASSCI",
  description: "Bulletins scolaires publiés",
}

export default async function StudentBulletinsPage({ searchParams }: { searchParams: Promise<{ spotlightBulletin?: string }> }) {
  const { spotlightBulletin } = await searchParams
  const id = /^[1-9]\d*$/.test(spotlightBulletin ?? "") ? Number(spotlightBulletin) : undefined
  return <StudentBulletinsClient key={spotlightBulletin ?? "all"} spotlightBulletinId={Number.isSafeInteger(id) ? id : undefined} />
}
