"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { useSpotlightCapability } from "@/lib/hooks/useSpotlightCapability"
import { useRouter } from "next/navigation"
import { ArrowUpRight, Search, Users, ClipboardList, FileText, CalendarDays, UserCheck, Receipt } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { familySpotlightPages, type FamilyRole } from "@/lib/spotlight/family-navigation"
import { useFamilySpotlightSearch, useFamilySpotlightSuggestions } from "@/lib/hooks/useFamilySpotlightSearch"
import { familyRecordAction } from "@/lib/spotlight/family-record-action"

export function FamilySpotlight({ role, label }: { role: FamilyRole; label: string }) {
  const { data: session, status } = useSession()
  if (status !== "authenticated" || session?.error || !session?.user?.id || !session.tenantId || session.user.role !== role) return null
  return <FamilyPalette key={JSON.stringify([session.tenantId, session.user.id, role])} role={role} label={label} tenantId={session.tenantId} userId={session.user.id} accessToken={session.accessToken} />
}

function FamilyPalette({ role, label, tenantId, userId, accessToken }: { role: FamilyRole; label: string; tenantId: string; userId: string; accessToken?: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const capability = useSpotlightCapability(open)
  const [query, setQuery] = useState("")
  const [previewMode, setPreviewMode] = useState(false)
  const [previewKey, setPreviewKey] = useState<string | null>(null)
  const pages = familySpotlightPages(role, role, query)
  const remote = useFamilySpotlightSearch({ role, query, open: open && capability.remoteEnabled, tenantId, userId, accessToken })
  const suggestions = useFamilySpotlightSuggestions({ role, query, open: open && capability.remoteEnabled, tenantId, userId, accessToken })
  const summary = suggestions.enabled && !suggestions.isFetching && !suggestions.isError ? suggestions.data : undefined
  const priorities = summary ? ({
    parent: [
      { key: "absences", label: "Enfants avec une absence aujourd’hui", count: summary.today_absence_count, href: "/parent/children" as const, icon: UserCheck },
      { key: "bulletins", label: "Bulletins publiés de mes enfants", count: summary.published_bulletin_count, href: "/parent/children" as const, icon: FileText },
    ],
    student: [
      { key: "courses", label: "Cours planifiés aujourd’hui", count: summary.today_course_count, href: "/student/timetable" as const, icon: CalendarDays },
      { key: "evaluations", label: "Évaluations prévues à partir d’aujourd’hui", count: summary.upcoming_evaluation_count, href: "/student/grades" as const, icon: ClipboardList },
      { key: "bulletins", label: "Mes bulletins publiés", count: summary.published_bulletin_count, href: "/student/bulletins" as const, icon: FileText },
    ],
  }[role]).filter(item => item.count !== null && item.count > 0) : []
  const pending = remote.waiting || (remote.enabled && remote.isFetching)
  const failed = remote.enabled && remote.isError
  const records = remote.enabled && !pending && !failed ? (remote.data?.results ?? []).filter(item => familyRecordAction(role, item)) : []

  const preview = previewMode ? records.find(item => `${item.type}-${item.id}` === previewKey) : undefined
  const previewAction = preview ? familyRecordAction(role, preview) : null

  function changeOpen(next: boolean) {
    setOpen(next)
    if (!next) {
      setQuery("")
      setPreviewMode(false)
      setPreviewKey(null)
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.repeat || event.isComposing || event.defaultPrevented) return
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable=true]")) return
      event.preventDefault()
      setOpen(value => !value)
      setQuery("")
      setPreviewMode(false)
      setPreviewKey(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        {/* Sous le bureau : une icône de 44 px. Au bureau : le champ d'origine. */}
        <Button variant="outline" className="h-11 w-11 justify-center p-0 max-lg:border-0 max-lg:bg-transparent max-lg:shadow-none lg:w-full lg:max-w-sm lg:justify-start lg:gap-2 lg:px-3" aria-label={`Rechercher dans mon espace ${label}`}>
          <Search className="h-4 w-4 shrink-0" />
          <span className="hidden min-w-0 flex-1 truncate text-left lg:block">Rechercher dans mon espace…</span>
          <kbd className="hidden shrink-0 rounded border px-1 text-xs text-muted-foreground xl:inline">Ctrl / ⌘ K</kbd>
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-w-xl flex-col gap-3 overflow-hidden p-4 motion-reduce:animate-none max-sm:!inset-0 max-sm:!left-0 max-sm:!top-0 max-sm:data-[state=open]:!animate-none max-sm:data-[state=closed]:!animate-none max-sm:h-[100dvh] max-sm:max-h-[100dvh] max-sm:w-full max-sm:max-w-none max-sm:!translate-x-0 max-sm:!translate-y-0 max-sm:rounded-none max-sm:border-0 sm:p-6 [&>button:last-child]:h-11 [&>button:last-child]:w-11">
        <DialogTitle className="pr-12">Spotlight {label}</DialogTitle>
        <DialogDescription className="pr-12">Retrouvez rapidement les pages de votre espace.</DialogDescription>
        <div className="flex shrink-0 items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">{previewMode ? "Sélectionnez un dossier pour l’aperçu." : "Sélectionnez un résultat pour l’ouvrir."}</span>
          <Button type="button" variant="outline" size="sm" className="min-h-11 shrink-0" aria-pressed={capability.remoteEnabled && previewMode} disabled={!capability.remoteEnabled} onClick={() => {
            setPreviewMode(value => !value)
            setPreviewKey(null)
          }}>Mode aperçu</Button>
        </div>
        <Command shouldFilter={false} className="min-h-0 flex-1 border sm:h-auto sm:flex-none">
          <CommandInput value={query} onValueChange={value => { setQuery(value); setPreviewKey(null) }} maxLength={100} className="h-12 text-base sm:text-sm" placeholder="Notes, bulletins, reçus…" aria-label={`Rechercher dans mon espace ${label}`} />
          <CommandList className="min-h-0 flex-1 max-sm:max-h-none sm:max-h-[55dvh]">
            {pending && <p role="status" className="p-3 text-xs text-muted-foreground">Recherche dans mes dossiers…</p>}
            {failed && <p role="alert" className="p-3 text-xs text-muted-foreground">Recherche indisponible. Vos raccourcis restent accessibles.</p>}
            {!pending && !failed && !pages.length && !records.length && <CommandEmpty>Aucun résultat.</CommandEmpty>}
            {suggestions.enabled && suggestions.isFetching && <p role="status" className="p-3 text-xs text-muted-foreground">Chargement de mes priorités…</p>}
            {suggestions.enabled && suggestions.isError && <p className="p-3 text-xs text-muted-foreground">Priorités indisponibles. Vos raccourcis restent accessibles.</p>}
            {priorities.length > 0 && (
              <CommandGroup heading="Mes priorités">
                {priorities.map(item => (
                  <CommandItem key={item.key} value={`priority-${item.key}`} className="min-h-14 gap-3 px-3" onSelect={() => {
                    if (!summary) return
                    changeOpen(false)
                    router.push(item.href)
                  }}>
                    <item.icon className="h-5 w-5 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1 font-medium">{item.label}</span>
                    <span className="rounded-md bg-muted px-2 py-1 text-sm font-semibold tabular-nums">{item.count}</span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {pages.length > 0 && (
              <CommandGroup heading={query.trim() ? "Résultats" : "Mes raccourcis"}>
                {pages.map(item => (
                  <CommandItem key={item.href} value={item.href} className="min-h-14 gap-3 px-3" onSelect={() => {
                    changeOpen(false)
                    router.push(item.href)
                  }}>
                    <item.icon className="h-5 w-5 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{item.title}</span>
                      <span className="block text-xs text-muted-foreground">{item.description}</span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {([
              { type: "child", title: "Mes enfants", icon: Users },
              { type: "evaluation", title: "Mes évaluations", icon: ClipboardList },
              { type: "bulletin", title: "Mes bulletins", icon: FileText },
              { type: "child_bulletin", title: "Bulletins de mes enfants", icon: FileText },
              { type: "certificate", title: "Certificats de scolarité", icon: FileText },
              { type: "attendance_certificate", title: "Attestations de fréquentation", icon: FileText },
              { type: "receipt", title: "Reçus encaissés", icon: Receipt },
            ] as const).map(group => {
              const items = records.filter(item => item.type === group.type)
              const Icon = group.icon
              if (!items.length) return null
              return (
                <CommandGroup key={group.type} heading={group.title}>
                  {items.map(item => {
                    const action = familyRecordAction(role, item)
                    if (!action) return null
                    return (
                      <CommandItem key={`${item.type}-${item.id}`} value={`${item.type}-${item.id}`} className="min-h-14 gap-3 px-3" onSelect={() => {
                        if (!remote.enabled || pending || failed) return
                        if (previewMode) {
                          setPreviewKey(`${item.type}-${item.id}`)
                          return
                        }
                        changeOpen(false)
                        router.push(action.href)
                      }}>
                        <Icon className="h-5 w-5 shrink-0 text-primary" />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{item.label}</span>
                          <span className="block text-xs text-muted-foreground">{item.subtitle ? `${item.subtitle} · ` : ""}{action.label}</span>
                        </span>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              )
            })}
          </CommandList>
        </Command>
        {preview && previewAction && (
          <section aria-label="Aperçu du résultat" className="shrink-0 space-y-2 rounded-lg border bg-muted/30 p-3">
            <p className="text-xs font-medium text-muted-foreground">Aperçu rapide</p>
            <p className="break-words text-sm font-semibold">{preview.label}</p>
            {preview.subtitle && <p className="break-words text-xs text-muted-foreground">{preview.subtitle}</p>}
            {["bulletin", "child_bulletin", "certificate", "attendance_certificate"].includes(preview.type) && <p className="text-xs text-muted-foreground">Les conditions de délivrance sont vérifiées dans la page du document.</p>}
            <div className="flex flex-wrap gap-2">
              <Button className="min-h-11 flex-1" onClick={() => {
                if (!remote.enabled || pending || failed) return
                changeOpen(false)
                router.push(previewAction.href)
              }}>{previewAction.label}</Button>
              <Button variant="outline" className="min-h-11" onClick={() => setPreviewKey(null)}>Fermer l’aperçu</Button>
            </div>
          </section>
        )}
      </DialogContent>
    </Dialog>
  )
}
