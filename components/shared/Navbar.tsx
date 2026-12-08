"use client"

import { SpotlightNavigation } from "@/components/spotlight/SpotlightNavigation"
import { PortalTopBar } from "@/components/shared/PortalTopBar"

interface NavbarProps {
  onMenuClick: () => void
}

/** La barre haute de l'administration : le tiroir s'ouvre par le bouton menu. */
export function Navbar({ onMenuClick }: NavbarProps) {
  return <PortalTopBar portail="admin" onMenuClick={onMenuClick} search={<SpotlightNavigation />} />
}
