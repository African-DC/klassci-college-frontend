"use client"

import Link from "next/link"
import { ArrowRight, Settings, Shield } from "lucide-react"
import { PageHero } from "@/components/shared/PageHero"
import { Skeleton } from "@/components/ui/skeleton"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import type { Route } from "next"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DataError } from "@/components/shared/DataError"
import { usePermissions } from "@/lib/hooks/usePermissions"
import { useSettings } from "@/lib/hooks/useSettings"
import {
  ArrearsPolicySection,
  ARREARS_POLICY_PERMISSION,
} from "@/components/admin/settings/ArrearsPolicySection"
import { TimetableSettingsSection } from "./TimetableSettingsSection"
import { ScheduleEventsManager } from "@/components/admin/timetable/ScheduleEventsManager"
import { SchoolInfoSection } from "./SchoolInfoSection"
import { TrashRetentionSection } from "./TrashRetentionSection"
import { TrimesterSection } from "./TrimesterSection"
import { EnrollmentHistorySection } from "@/components/admin/settings/EnrollmentHistorySection"
import { HolidaySection } from "./HolidaySection"
import { NotificationSection } from "./NotificationSection"
import { PdfIdentitySection } from "./PdfIdentitySection"
import { MailPulseSection } from "./MailPulseSection"
import { PaymentMethodSection } from "./PaymentMethodSection"
import { FundingCatalogSection } from "./funding/FundingCatalogSection"
import { FundingPolicySection } from "./funding/FundingPolicySection"

// Onglets adressables par la palette Spotlight (?tab=…). Un onglet absent des droits reste sans contenu.
const SETTINGS_TABS = ["school", "identity", "trimesters", "timetable", "payment-methods", "funding", "funding-policy", "arrears", "notifications", "mailpulse"] as const

export function SettingsPageClient() {
  const { data: settings, isLoading, isError, refetch } = useSettings()
  const requestedTab = useSearchParams().get("tab")
  const defaultTab = SETTINGS_TABS.find(tab => tab === requestedTab) ?? "school"
  // Onglet suivi : une adresse ?tab= reçue pendant que la page est déjà ouverte change aussi l'onglet.
  const [tab, setTab] = useState<string>(defaultTab)
  useEffect(() => { setTab(defaultTab) }, [defaultTab])
  const router = useRouter()
  const pathname = usePathname()
  // Chaque clic d'onglet réécrit l'adresse : la même adresse rouverte depuis la palette rouvre le même onglet.
  const changeTab = (value: string) => {
    setTab(value)
    router.replace(`${pathname}?tab=${value}` as Route, { scroll: false })
  }
  // Le droit, jamais le rôle : une école qui confie les règles d'argent à son
  // économe lui ouvre cet onglet sans qu'on touche au code.
  const { has } = usePermissions()
  const peutReglerLesDettes = has(ARREARS_POLICY_PERMISSION)
  const peutModifierHoraires = has("admin:academic-years:update")

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <PageHero
        icon={Settings}
        title="Paramètres"
        subtitle="Configuration de l'établissement et des notifications"
      />

      {/* Contenu */}
      {isLoading ? (
        <SettingsSkeleton />
      ) : isError ? (
        <DataError message="Impossible de charger les paramètres." onRetry={() => refetch()} />
      ) : settings ? (
        <Tabs value={tab} onValueChange={changeTab} className="space-y-6">
          <div className="-mx-2 overflow-x-auto px-2 pb-2">
          <TabsList className="w-max max-w-none">
            <TabsTrigger value="school">Établissement</TabsTrigger>
            <TabsTrigger value="identity">Identité visuelle</TabsTrigger>
            <TabsTrigger value="trimesters">Calendrier</TabsTrigger>
            <TabsTrigger value="timetable">Emploi du temps</TabsTrigger>
            <TabsTrigger value="payment-methods">Moyens de paiement</TabsTrigger>
            {has("funding:read") && <TabsTrigger value="funding">Organismes financeurs</TabsTrigger>}
            {has("funding:policy:read") && <TabsTrigger value="funding-policy">Validation des prises en charge</TabsTrigger>}
            {peutReglerLesDettes ? <TabsTrigger value="arrears">Réinscriptions</TabsTrigger> : null}
            <TabsTrigger value="notifications">Notifications</TabsTrigger>
            <TabsTrigger value="mailpulse">MailPulse</TabsTrigger>
          </TabsList>
          </div>

          <TabsContent value="school">
            <SchoolInfoSection settings={settings} />
            <TrashRetentionSection />
          </TabsContent>

          <TabsContent value="identity">
            <PdfIdentitySection settings={settings} isLoading={isLoading} />
          </TabsContent>

          <TabsContent value="trimesters" className="space-y-6">
            <TrimesterSection settings={settings} />
            <HolidaySection settings={settings} />
            <EnrollmentHistorySection settings={settings} />
          </TabsContent>

          <TabsContent value="timetable" className="space-y-4">
            <TimetableSettingsSection settings={settings} canEdit={peutModifierHoraires} />
            <div className="flex justify-end"><ScheduleEventsManager /></div>
          </TabsContent>

          <TabsContent value="payment-methods">
            <PaymentMethodSection />
          </TabsContent>

          {has("funding:read") && (
            <TabsContent value="funding"><FundingCatalogSection /></TabsContent>
          )}

          {has("funding:policy:read") && (
            <TabsContent value="funding-policy"><FundingPolicySection /></TabsContent>
          )}

          {peutReglerLesDettes ? (
            <TabsContent value="arrears">
              <ArrearsPolicySection />
            </TabsContent>
          ) : null}

          <TabsContent value="notifications">
            <NotificationSection settings={settings} />
          </TabsContent>

          <TabsContent value="mailpulse">
            <MailPulseSection />
          </TabsContent>
        </Tabs>
      ) : null}

      {/* Discoverability link to roles & permissions */}
      <Link
        href="/admin/roles"
        aria-label="Accéder à la gestion des rôles et permissions"
        className="group flex items-center gap-4 rounded-xl border bg-card p-5 transition-colors hover:border-primary/30 hover:bg-primary/[0.02]"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Shield aria-hidden="true" className="h-5 w-5 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-medium">Rôles &amp; permissions</p>
          <p className="text-sm text-muted-foreground">
            Configurez qui peut faire quoi dans votre établissement (créer des évaluations, valider
            les paiements, gérer les inscriptions…).
          </p>
        </div>
        <ArrowRight
          aria-hidden="true"
          className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
        />
      </Link>
    </div>
  )
}

function SettingsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-10 w-full max-w-xs" />
      <div className="space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-3/4" />
      </div>
    </div>
  )
}
