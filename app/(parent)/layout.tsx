import { FamilySpotlight } from "@/components/spotlight/FamilySpotlight"
import { PortalShell } from "@/components/shared/PortalShell"
import { ParentNav } from "@/components/shared/ParentNav"

// Auth-gated pages — voir commentaire dans (admin)/layout.tsx
export const dynamic = "force-dynamic"

export default function ParentLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <PortalShell portail="parent" label="Parent" nav={<ParentNav />} search={<FamilySpotlight role="parent" label="parent" />}>
      {children}
    </PortalShell>
  )
}
