"use client"

import { useCallback, useState } from "react"
import Link from "next/link"
import type { Route } from "next"
import { Hourglass } from "lucide-react"
import { PageHero } from "@/components/shared/PageHero"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { AGING_SCOPES, type AgingFilters, type AgingScope } from "@/lib/contracts/receivables"
import { useAcademicYears } from "@/lib/hooks/useAcademicYears"
import { useClasses } from "@/lib/hooks/useClasses"
import { useFiltresUrl } from "@/lib/hooks/useFiltresUrl"
import { usePermissions } from "@/lib/hooks/usePermissions"
import { AGING_PAGE_SIZE, useAging } from "@/lib/hooks/useReceivables"
import { formatFcfa } from "@/lib/utils/money"
import { AgingActions } from "./AgingActions"
import { AgingRows } from "./AgingRows"
import { AgingToolbar } from "./AgingToolbar"
import { CollectionSheet } from "./CollectionSheet"
import { ReminderSheet } from "./ReminderSheet"

const KEYS = ["annee", "classe", "q", "vue", "page", "dossier"] as const

function Notice({ children, alert = false }: { children: React.ReactNode; alert?: boolean }) {
  return (
    <div role={alert ? "alert" : undefined} className="space-y-3 rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
      {children}
    </div>
  )
}

const EMPTY: Record<AgingScope, string> = {
  overdue: "Aucune famille n'est en retard.",
  todo: "Aucune famille à contacter aujourd'hui.",
  waiting: "Aucune promesse ni aucun rappel en cours.",
  disputed: "Aucune créance contestée.",
  open: "Aucun frais obligatoire ne reste à payer.",
}

function emptyMessage(filters: AgingFilters): string {
  if (filters.search || filters.class_id) return "Aucune créance ne correspond à ces filtres."
  return EMPTY[filters.scope]
}

/** Qui doit quoi, depuis quand : le retard le plus ancien en premier. */
export function AgingPageClient() {
  const { has, isLoading: permissionsLoading } = usePermissions()
  const allowed = !permissionsLoading && has("payments:read:all")
  const { valeurs, set } = useFiltresUrl(KEYS)
  const yearsQuery = useAcademicYears({ size: 100 })
  const { data: classesData } = useClasses({ size: 100 })

  const years = yearsQuery.data?.items ?? []
  const yearId = Number(valeurs.annee) || (years.find((year) => year.is_current) ?? years[0])?.id
  const scope: AgingScope = AGING_SCOPES.find((entry) => entry.value === valeurs.vue)?.value ?? "overdue"
  const page = Math.max(1, Math.trunc(Number(valeurs.page)) || 1)
  const filters: AgingFilters | null = allowed && yearId
    ? {
        academic_year_id: yearId,
        scope,
        ...(Number(valeurs.classe) ? { class_id: Number(valeurs.classe) } : {}),
        ...(valeurs.q ? { search: valeurs.q } : {}),
      }
    : null
  const aging = useAging(filters, page)
  const { data } = aging

  const [reminding, setReminding] = useState(false)
  const canFollow = allowed && has("collections:manage")
  const fileId = canFollow ? Number(valeurs.dossier) : 0
  const openFile = (studentId: number) => set({ dossier: studentId })

  const onSearch = useCallback((q: string) => set({ q, page: "" }, { historique: false }), [set])

  if (permissionsLoading) return <Skeleton className="h-72 rounded-2xl" />
  if (!allowed) {
    return (
      <Notice>
        La balance âgée est réservée aux comptes qui consultent les paiements de toutes les
        caisses. Demandez cet accès à la direction.
      </Notice>
    )
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / AGING_PAGE_SIZE)) : 1
  const failed = yearsQuery.isError ? yearsQuery : aging.isError ? aging : null

  return (
    <div className="space-y-3">
      <PageHero
        variant="compact"
        icon={Hourglass}
        title="Balance âgée"
        subtitle="Ce que les familles doivent, et depuis quand"
        actions={
          <AgingActions
            filters={filters}
            classes={failed ? [] : data?.by_class ?? []}
            onPickClass={(id) => set({ classe: id, page: "" })}
            onRemind={has("collections:remind") ? () => setReminding(true) : undefined}
          />
        }
        kpis={data && !failed ? [
          { label: "Total échu", value: formatFcfa(data.totals.overdue) },
          { label: "Élèves en retard", value: data.totals.overdue_enrollments },
        ] : undefined}
      />

      <AgingToolbar
        search={valeurs.q}
        onSearch={onSearch}
        scope={scope}
        onScope={(vue) => set({ vue: vue === "overdue" ? "" : vue, page: "" })}
        classId={valeurs.classe}
        classes={(classesData?.items ?? []).map((item) => ({ value: String(item.id), label: item.name }))}
        onClass={(classe) => set({ classe, page: "" })}
        yearId={yearId ? String(yearId) : ""}
        years={years.map((year) => ({ value: String(year.id), label: year.is_current ? `${year.name} (en cours)` : year.name }))}
        onYear={(annee) => set({ annee, page: "" })}
      />

      {data && !failed && !data.has_grid && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Aucune tranche n&apos;est définie pour cette année : sans date d&apos;échéance, seuls les
          accords individuels peuvent être en retard.{" "}
          <Link href={"/admin/installments" as Route} className="font-semibold underline">Définir les tranches</Link>
        </p>
      )}

      {failed ? (
        <Notice alert>
          <p>Impossible de charger la balance âgée. {failed.error?.message}</p>
          <Button variant="outline" className="h-11" onClick={() => void failed.refetch()}>Réessayer</Button>
        </Notice>
      ) : yearsQuery.isSuccess && !yearId ? (
        <Notice>Aucune année scolaire n&apos;est encore créée.</Notice>
      ) : !data || !filters ? (
        <div aria-label="Chargement de la balance âgée" className="space-y-2">
          {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
        </div>
      ) : data.total === 0 ? (
        <Notice>{emptyMessage(filters)}</Notice>
      ) : data.items.length === 0 ? (
        <Notice>
          <p>Cette page n&apos;existe plus : des dossiers ont été réglés.</p>
          <Button variant="outline" className="h-11" onClick={() => set({ page: "" })}>Revenir au début</Button>
        </Notice>
      ) : (
        <div aria-busy={aging.isFetching} className={aging.isPlaceholderData ? "opacity-60" : undefined}>
          <AgingRows rows={data.items} labels={data.bucket_labels} onFollow={canFollow ? openFile : undefined} />
        </div>
      )}

      {data && !failed && data.total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <p role="status">
            {data.total} élève(s) · {formatFcfa(data.totals.remaining)} restent à payer · Calculé à{" "}
            {data.computed_at.slice(11, 16)}
          </p>
          {pages > 1 && (
            <div className="flex items-center gap-2">
              <Button variant="outline" className="h-11" disabled={page <= 1} onClick={() => set({ page: page - 1 })}>Précédent</Button>
              <span>{page}/{pages}</span>
              <Button variant="outline" className="h-11" disabled={page >= pages} onClick={() => set({ page: page + 1 })}>Suivant</Button>
            </div>
          )}
        </div>
      )}
      {fileId > 0 && <CollectionSheet studentId={fileId} onOpen={openFile} onClose={() => set({ dossier: "" })} />}
      {reminding && filters && (
        <ReminderSheet
          filters={{ academic_year_id: filters.academic_year_id, class_id: filters.class_id, search: filters.search }}
          scopeLabel={[
            years.find((year) => year.id === yearId)?.name,
            classesData?.items.find((item) => item.id === filters.class_id)?.name ?? (filters.class_id ? "Classe choisie" : "Toutes les classes"),
            filters.search && `Recherche : ${filters.search}`,
          ].filter(Boolean).join(" · ")}
          onClose={() => setReminding(false)}
        />
      )}
      <p className="text-xs text-muted-foreground">
        Frais obligatoires, toutes caisses confondues. Un versement solde d&apos;abord
        l&apos;échéance la plus ancienne. Une prise en charge validée compte comme réglée par la famille.
      </p>
    </div>
  )
}
