"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import type { Route } from "next"
import { useTeacherSpotlightSearch } from "@/lib/hooks/useTeacherSpotlightSearch"
import { ArrowUpRight, CalendarDays, GraduationCap, Search, School, ClipboardList } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { teacherSpotlightPages } from "@/lib/spotlight/teacher-navigation"

export function TeacherSpotlight() {
  const { data: session, status } = useSession()
  if (status !== "authenticated" || session?.error || !session?.user?.id || !session.tenantId || session.user.role !== "teacher") return null
  return <TeacherSpotlightContent key={JSON.stringify([session.tenantId, session.user.id, session.user.role])} tenantId={session.tenantId} userId={session.user.id} accessToken={session.accessToken} />
}

function TeacherSpotlightContent({ tenantId, userId, accessToken }: { tenantId: string; userId: string; accessToken?: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const pages = teacherSpotlightPages(query, true)
  const remote = useTeacherSpotlightSearch({ query, open, tenantId, userId, accessToken })
  const records = remote.enabled && !remote.isFetching && !remote.isError ? remote.data?.results ?? [] : []
  const pending = remote.waiting || (remote.enabled && remote.isFetching)
  const failed = remote.enabled && remote.isError
  function changeOpen(next: boolean) {
    setOpen(next)
    if (!next) setQuery("")
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.repeat || event.isComposing || event.defaultPrevented) return
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable=true]")) return
      event.preventDefault()
      setOpen(value => !value)
      setQuery("")
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-11 w-full max-w-sm justify-start gap-2 px-3" aria-label="Rechercher dans mon espace enseignant">
          <Search className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate text-left">Rechercher dans mon espace…</span>
          <kbd className="hidden shrink-0 rounded border px-1 text-xs text-muted-foreground xl:inline">Ctrl / ⌘ K</kbd>
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-w-xl flex-col gap-3 overflow-hidden p-4 motion-reduce:animate-none max-sm:!inset-0 max-sm:!left-0 max-sm:!top-0 max-sm:data-[state=open]:!animate-none max-sm:data-[state=closed]:!animate-none max-sm:h-[100dvh] max-sm:max-h-[100dvh] max-sm:w-full max-sm:max-w-none max-sm:!translate-x-0 max-sm:!translate-y-0 max-sm:rounded-none max-sm:border-0 sm:p-6 [&>button:last-child]:flex [&>button:last-child]:h-11 [&>button:last-child]:w-11 [&>button:last-child]:items-center [&>button:last-child]:justify-center [&>button:last-child]:right-2 [&>button:last-child]:top-2">
        <DialogTitle className="pr-12">Spotlight enseignant</DialogTitle>
        <DialogDescription className="pr-12">Ouvrez rapidement vos pages de travail.</DialogDescription>
        <Command shouldFilter={false} className="min-h-0 flex-1 border sm:h-auto sm:flex-none">
          <CommandInput value={query} onValueChange={setQuery} maxLength={100} className="h-12 text-base sm:text-sm" placeholder="Notes, appel, élève, cours…" aria-label="Rechercher dans mon espace enseignant" />
          <CommandList className="min-h-0 flex-1 max-sm:max-h-none sm:max-h-[55dvh]">
            {pending && <p role="status" className="p-3 text-sm text-muted-foreground">Recherche dans mes dossiers…</p>}
            {failed && <p role="alert" className="p-3 text-sm text-muted-foreground">Recherche des dossiers indisponible. Les raccourcis restent accessibles.</p>}
            {!pending && !failed && pages.length === 0 && records.length === 0 && <CommandEmpty>Aucun résultat. Essayez « notes » ou « appel ».</CommandEmpty>}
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
              { type: "class", label: "Mes classes", icon: School },
              { type: "evaluation", label: "Mes évaluations", icon: ClipboardList },
              { type: "student", label: "Mes élèves", icon: GraduationCap },
              { type: "course", label: "Mes cours", icon: CalendarDays },
            ] as const).map(group => {
              const items = records.filter(item => item.type === group.type)
              const Icon = group.icon
              if (!items.length) return null
              return (
                <CommandGroup key={group.type} heading={group.label}>
                  {items.map(item => (
                    <CommandItem key={`${item.type}-${item.id}`} value={`${item.type}-${item.id}`} className="min-h-14 gap-3 px-3" onSelect={() => {
                      if (!remote.enabled || remote.isFetching || remote.isError) return
                      const href = item.type === "class"
                        ? `/teacher/classes?spotlightClass=${item.id}`
                        : item.type === "evaluation"
                          ? `/teacher/grades?spotlightEvaluation=${item.id}`
                          : item.type === "student" && item.class_id
                            ? `/teacher/classes?spotlightClass=${item.class_id}`
                            : item.type === "course" ? "/teacher/timetable" : null
                      if (!href) return
                      changeOpen(false)
                      router.push(href as Route)
                    }}>
                      <Icon className="h-5 w-5 shrink-0 text-primary" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{item.label}</span>
                        <span className="block text-xs text-muted-foreground">{item.subtitle ?? group.label}{item.type === "student" ? " · Ouvrir ma classe" : item.type === "course" ? " · Mon emploi du temps" : ""}</span>
                      </span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </CommandItem>
                  ))}
                </CommandGroup>
              )
            })}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
