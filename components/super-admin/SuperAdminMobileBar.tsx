"use client"

import Link from "next/link"
import { useState } from "react"
import { PortalTopBar } from "@/components/shared/PortalTopBar"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { SUPER_ADMIN_NAV } from "@/components/super-admin/navigation"

/**
 * La barre du super-administrateur sur téléphone. Le bouton menu ouvre les
 * pages du portail, que le bureau affiche en ligne.
 */
export function SuperAdminMobileBar() {
  const [menuOuvert, setMenuOuvert] = useState(false)

  return (
    <>
      <PortalTopBar portail="super-admin" onMenuClick={() => setMenuOuvert(true)} />
      <Dialog open={menuOuvert} onOpenChange={setMenuOuvert}>
        <DialogContent className="max-w-sm">
          <DialogTitle>Super Admin</DialogTitle>
          <DialogDescription>Choisissez une page du portail.</DialogDescription>
          <nav aria-label="Super Admin" className="mt-2 flex flex-col gap-1">
            {SUPER_ADMIN_NAV.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOuvert(false)}
                  className="inline-flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </DialogContent>
      </Dialog>
    </>
  )
}
