import { Suspense } from "react"
import { StudentsPageClient } from "@/components/admin/students/StudentsPageClient"

export const metadata = { title: "Élèves | KLASSCI" }

export default function StudentsPage() {
  return (
    <Suspense fallback={null}>
      <StudentsPageClient />
    </Suspense>
  )
}
