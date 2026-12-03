"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Search, ArrowUpRight, GraduationCap, School } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Command, CommandInput, CommandList, CommandItem, CommandEmpty, CommandGroup } from "@/components/ui/command"
import { useSession } from "next-auth/react"
import { useSpotlightSearch } from "@/lib/hooks/useSpotlightSearch"
import { visibleSearchResults, searchResultRoute } from "@/lib/spotlight/remote"
import { usePermissions } from "@/lib/hooks/usePermissions"
import { spotlightPages } from "@/lib/spotlight/navigation"
import { NAV_ICONS, type NavIconName } from "@/lib/navigation/icons"

export function SpotlightNavigation() {
  const { data: session, status } = useSession()
  const identity = status === "authenticated" && !session?.error
    ? JSON.stringify([session?.tenantId, session?.user.id, session?.user.role])
    : "anonymous"
  return <SpotlightNavigationContent key={identity} />
}

function SpotlightNavigationContent() {
  const router = useRouter()
  const { permissions, isLoading, isFetching } = usePermissions()
  const { data: session, status } = useSession()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const ready = status === "authenticated" && !session?.error && !isLoading
  const pages = spotlightPages(ready ? permissions : undefined, query)
  const remote = useSpotlightSearch({ query, open, permissions, ready: ready && !isFetching, userId: session?.user.id, role: session?.user.role, tenantId: session?.tenantId, accessToken: session?.accessToken })
  const results = remote.enabled && !remote.isFetching && !remote.isError ? visibleSearchResults(remote.data?.results ?? [], permissions) : []
  const remoteEnabled = remote.enabled
  const pending = remote.waiting || (remoteEnabled && remote.isFetching)
  const failed = remoteEnabled && remote.isError
  const changeOpen = (next: boolean) => {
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
        <Button variant="outline" className="h-10 max-w-full gap-2 px-2.5 md:w-64 md:justify-start md:px-3" aria-label="Rechercher dans KLASSCI">
          <Search className="h-4 w-4 shrink-0" />
          <span className="hidden truncate md:inline">Rechercher dans KLASSCI…</span>
          <kbd className="ml-auto hidden rounded border px-1 text-xs text-muted-foreground lg:inline">Ctrl / ⌘ K</kbd>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl gap-3 p-4 sm:p-6">
        <DialogTitle>Spotlight</DialogTitle>
        <DialogDescription>Retrouvez vos pages et, lorsque disponible, les élèves et classes autorisés.</DialogDescription>
        <Command shouldFilter={false} className="border">
          <CommandInput value={query} onValueChange={setQuery} maxLength={100} placeholder="Nom, matricule, classe, page…" aria-label="Rechercher dans KLASSCI" />
          <CommandList className="max-h-[45dvh]">
            {isLoading ? <p role="status" className="p-4 text-sm text-muted-foreground">Chargement des accès…</p> : (
              <>
                {!pending && !failed && results.length === 0 && <CommandEmpty>Aucun résultat. Essayez un autre mot.</CommandEmpty>}
                {results.filter(item => item.type === "student").length > 0 && (
                  <CommandGroup heading="Élèves">
                    {results.filter(item => item.type === "student").map(item => (
                      <CommandItem key={`student-${item.id}`} value={`student-${item.id}`} className="min-h-12 gap-3 px-3" onSelect={() => { changeOpen(false); router.push(searchResultRoute(item)) }}>
                        <GraduationCap className="h-4 w-4 text-muted-foreground" />
                        <span className="min-w-0 flex-1"><span className="block truncate font-medium">{item.label}</span>{item.subtitle && <span className="block truncate text-xs text-muted-foreground">{item.subtitle}</span>}</span>
                        <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
                {results.filter(item => item.type === "class").length > 0 && (
                  <CommandGroup heading="Classes">
                    {results.filter(item => item.type === "class").map(item => (
                      <CommandItem key={`class-${item.id}`} value={`class-${item.id}`} className="min-h-12 gap-3 px-3" onSelect={() => { changeOpen(false); router.push(searchResultRoute(item)) }}>
                        <School className="h-4 w-4 text-muted-foreground" />
                        <span className="min-w-0 flex-1 truncate font-medium">{item.label}</span>
                        <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
                <CommandGroup heading="Pages">
                  {pages.map(page => {
                    const Icon = NAV_ICONS[page.iconName as NavIconName]
                    return (
                      <CommandItem key={page.href} value={page.href} className="min-h-12 gap-3 px-3" onSelect={() => {
                        changeOpen(false)
                        router.push(page.href)
                      }}>
                        {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{page.label}</span>
                          <span className="block truncate text-xs text-muted-foreground">{page.section}{page.group ? " / " + page.group : ""}</span>
                        </span>
                        <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
        {pending && <p role="status" className="text-sm text-muted-foreground">Recherche des dossiers…</p>}
        {failed && <div role="status" className="flex items-center justify-between gap-2 text-sm"><span>Recherche des dossiers indisponible. Les pages restent accessibles.</span><Button variant="outline" size="sm" onClick={() => void remote.refetch()}>Réessayer</Button></div>}
        <p className="hidden text-xs text-muted-foreground sm:block">↑ ↓ Naviguer · Entrée Ouvrir · Échap Fermer</p>
      </DialogContent>
    </Dialog>
  )
}
