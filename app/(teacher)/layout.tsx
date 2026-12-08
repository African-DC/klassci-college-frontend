import { TeacherSpotlight } from "@/components/spotlight/TeacherSpotlight"
import { PortalShell } from "@/components/shared/PortalShell"
import { TeacherNav, TeacherSidebar } from "@/components/shared/TeacherNav"

// Auth-gated pages — voir commentaire dans (admin)/layout.tsx
export const dynamic = "force-dynamic"

export default function TeacherLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <PortalShell
      portail="teacher"
      label="Enseignant"
      nav={<TeacherNav />}
      sidebar={<TeacherSidebar />}
      search={<TeacherSpotlight />}
    >
      {children}
    </PortalShell>
  )
}
