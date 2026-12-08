import { Suspense } from "react"
import { SettingsPageClient } from "@/components/admin/settings/SettingsPageClient"

export const metadata = { title: "Paramètres | KLASSCI" }

export default function SettingsPage() {
  return (
    <Suspense fallback={null}>
      <SettingsPageClient />
    </Suspense>
  )
}
