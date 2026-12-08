import type { Route } from "next"
import { Activity, Building2, KeyRound, LifeBuoy, ScrollText, type LucideIcon } from "lucide-react"

export interface SuperAdminNavItem {
  href: Route
  label: string
  icon: LucideIcon
}

/** Les pages du portail super-administrateur, partagées par le bureau et le téléphone. */
export const SUPER_ADMIN_NAV: SuperAdminNavItem[] = [
  { href: "/super-admin/tenants" as Route, label: "Établissements", icon: Building2 },
  { href: "/super-admin/pats" as Route, label: "Tokens", icon: KeyRound },
  { href: "/super-admin/diagnose" as Route, label: "Diagnostic", icon: Activity },
  { href: "/super-admin/logs" as Route, label: "Journaux", icon: ScrollText },
  { href: "/super-admin/incidents" as Route, label: "Incidents", icon: LifeBuoy },
]
