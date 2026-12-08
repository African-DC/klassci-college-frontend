"use client"

import { Toaster } from "sonner"
import { PortalTopBar, type TopBarPortail } from "@/components/shared/PortalTopBar"

interface PortalShellProps {
  /** Portail courant : il porte le lien d'accueil, le profil et la nav. */
  portail: Exclude<TopBarPortail, "admin" | "super-admin">
  label: string
  nav: React.ReactNode
  /** Optional desktop sidebar — when provided, the layout switches to a
   *  sidebar+main row on md+ screens while keeping `nav` as the mobile
   *  bottom-nav. The sidebar component must apply its own `hidden md:flex`
   *  to stay invisible on mobile. */
  sidebar?: React.ReactNode
  search?: React.ReactNode
  children: React.ReactNode
}

export function PortalShell({ portail, label, nav, sidebar, search, children }: PortalShellProps) {
  return (
    <div className="flex min-h-screen bg-background">
      {sidebar}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-40">
          <PortalTopBar portail={portail} libelle={label} search={search} />
        </div>

        <main className="flex-1 px-4 py-4 pb-24 md:px-8 md:py-6 md:pb-8">
          {children}
        </main>

        {nav}
      </div>
      <Toaster richColors />
    </div>
  )
}
