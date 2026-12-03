"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { ArrowUpRight, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { teacherShortcuts } from "@/lib/spotlight/teacher"
import { getTokenTenant } from "@/lib/utils/jwt"

export function TeacherSpotlight() {
  const { data: session, status } = useSession()
  if (status !== "authenticated" || session?.error || session?.user.role !== "teacher" || !session.user.id || !session.accessToken) return null
  const tenant = getTokenTenant(session.accessToken)
  if (!tenant) return null
  return <TeacherSpotlightContent key={JSON.stringify([tenant, session.user.id, session.user.role])} />
}

function TeacherSpotlightContent() {
  const router = useRouter()
  const { data: session, status } = useSession()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const role = status === "authenticated" && !session?.error ? session?.user.role : undefined
  const results = teacherShortcuts(role, query)
  const changeOpen = (next: boolean) => {
    setOpen(next)
    if (!next) setQuery("")
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) ||
          event.altKey || event.shiftKey || event.repeat || event.isComposing || event.defaultPrevented) return
      const target = event.target
      if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable=true]")) return
      event.preventDefault()
      setQuery("")
      setOpen(true)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-11 w-full max-w-md justify-start gap-2" aria-label="Rechercher dans mon espace enseignant">
          <Search className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate text-left">Rechercher dans mon espace</span>
          <kbd className="hidden text-xs text-muted-foreground sm:inline">Ctrl K</kbd>
        </Button>
      </DialogTrigger>
      <DialogContent className="flex flex-col gap-2 p-3 sm:max-w-xl max-sm:!inset-0 max-sm:!left-0 max-sm:!top-0 max-sm:!h-[100dvh] max-sm:!max-h-[100dvh] max-sm:!w-full max-sm:!max-w-full max-sm:!translate-x-0 max-sm:!translate-y-0 max-sm:data-[state=open]:!animate-none max-sm:data-[state=closed]:!animate-none"
        onOpenAutoFocus={event => { event.preventDefault(); inputRef.current?.focus() }}>
        <DialogTitle className="pr-8">Spotlight enseignant</DialogTitle>
        <DialogDescription>Accédez rapidement aux pages de votre espace pédagogique.</DialogDescription>
        <Command shouldFilter={false} className="min-h-0 flex-1">
          <CommandInput ref={inputRef} aria-label="Rechercher dans mon espace enseignant" placeholder="Notes, appel, emploi du temps…" value={query} onValueChange={setQuery} />
          <CommandList className="max-h-none min-h-0 flex-1 sm:max-h-[55dvh]">
            {results.length === 0 && <CommandEmpty>Aucun raccourci trouvé.</CommandEmpty>}
            {results.length > 0 && <CommandGroup heading={query.trim() ? "Résultats" : "À portée de main"}>
              {results.map(item => (
                <CommandItem key={item.href} value={item.href} className="min-h-12 gap-3 px-3" onSelect={() => {
                  const allowed = teacherShortcuts(role, query).find(candidate => candidate.href === item.href)
                  if (!allowed) return
                  changeOpen(false)
                  router.push(allowed.href)
                }}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{item.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{item.description}</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </CommandItem>
              ))}
            </CommandGroup>}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
