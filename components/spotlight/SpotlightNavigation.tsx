"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Search, ArrowUpRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Command, CommandInput, CommandList, CommandItem, CommandEmpty, CommandGroup } from "@/components/ui/command"
import { usePermissions } from "@/lib/hooks/usePermissions"
import { spotlightPages } from "@/lib/spotlight/navigation"
import { NAV_ICONS, type NavIconName } from "@/lib/navigation/icons"

export function SpotlightNavigation() {
  const router = useRouter()
  const { permissions, isLoading } = usePermissions()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const pages = spotlightPages(isLoading ? undefined : permissions, query)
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
        <Button variant="outline" className="h-10 max-w-full gap-2 px-2.5 md:w-64 md:justify-start md:px-3" aria-label="Rechercher une page">
          <Search className="h-4 w-4 shrink-0" />
          <span className="hidden truncate md:inline">Rechercher une page…</span>
          <kbd className="ml-auto hidden rounded border px-1 text-xs text-muted-foreground lg:inline">Ctrl / ⌘ K</kbd>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl gap-3 p-4 sm:p-6">
        <DialogTitle>Spotlight</DialogTitle>
        <DialogDescription>Retrouvez rapidement les pages auxquelles vous avez accès.</DialogDescription>
        <Command shouldFilter={false} className="border">
          <CommandInput value={query} onValueChange={setQuery} placeholder="Élèves, caisse, bulletins…" aria-label="Rechercher une page" />
          <CommandList className="max-h-[45dvh]">
            {isLoading ? <p role="status" className="p-4 text-sm text-muted-foreground">Chargement des accès…</p> : (
              <>
                <CommandEmpty>Aucune page trouvée. Essayez un autre mot.</CommandEmpty>
                <CommandGroup heading={query.trim() ? "Résultats" : "Pages disponibles"}>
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
        <p className="hidden text-xs text-muted-foreground sm:block">↑ ↓ Naviguer · Entrée Ouvrir · Échap Fermer</p>
      </DialogContent>
    </Dialog>
  )
}
