"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Search, ArrowUpRight, GraduationCap, School, Users, UserCheck, ClipboardList, Zap, Star, History, Settings2, Receipt, CalendarClock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Command, CommandInput, CommandList, CommandItem, CommandEmpty, CommandGroup } from "@/components/ui/command"
import type { SearchResult } from "@/lib/contracts/search"
import { useSession } from "next-auth/react"
import { useSpotlightCapability } from "@/lib/hooks/useSpotlightCapability"
import { SpotlightPreview } from "./SpotlightPreview"
import { canUseIntent, intentLabel, intentRoute, parseIntent, interpretSchoolQuestion } from "@/lib/spotlight/intents"
import { SpotlightPreferences } from "./SpotlightPreferences"
import { spotlightSuggestions, reviewCountLabel, absenceCountLabel, pendingEvaluationCountLabel, unpaidFeeLineCountLabel } from "@/lib/spotlight/suggestions"
import { useSpotlightSuggestions } from "@/lib/hooks/useSpotlightSuggestions"
import { useSpotlightPreferences } from "@/lib/hooks/useSpotlightPreferences"
import { changeFavorite, preferenceKey, recordShortcut, resolveShortcuts, shortcutCatalog } from "@/lib/spotlight/preferences"
import { useSpotlightPreview } from "@/lib/hooks/useSpotlightPreview"
import { useSpotlightSearch } from "@/lib/hooks/useSpotlightSearch"
import { visibleSearchResults, searchResultRoute, isReceiptQuery, isEventQuery } from "@/lib/spotlight/remote"
import { usePermissions } from "@/lib/hooks/usePermissions"
import { contextualActions, spotlightActions } from "@/lib/spotlight/actions"
import { spotlightPages } from "@/lib/spotlight/navigation"
import { rankDestinations, recordSearchOffers, type Destination, type RecordSearchOffer } from "@/lib/spotlight/destinations"
import { SpotlightRankedGroups, offerValue, rankedValue } from "./SpotlightRankedGroups"
import { NAV_ICONS, type NavIconName } from "@/lib/navigation/icons"

const SEARCH_GROUPS = [
  { type: "student", label: "Élèves", icon: GraduationCap },
  { type: "class", label: "Classes", icon: School },
  { type: "teacher", label: "Enseignants", icon: UserCheck },
  { type: "parent", label: "Parents", icon: Users },
  { type: "enrollment", label: "Inscriptions de l’année courante", icon: ClipboardList },
  { type: "receipt", label: "Reçus encaissés", icon: Receipt },
  { type: "event", label: "Pauses et activités scolaires", icon: CalendarClock },
] as const satisfies readonly { type: SearchResult["type"]; label: string; icon: typeof School }[]

export function SpotlightNavigation() {
  const { data: session, status } = useSession()
  const identity = status === "authenticated" && !session?.error
    ? JSON.stringify([session?.tenantId, session?.user.id, session?.user.role])
    : "anonymous"
  return <SpotlightNavigationContent key={identity} />
}

function SpotlightNavigationContent() {
  const router = useRouter()
  const pathname = usePathname()
  const { permissions, isLoading, isFetching } = usePermissions()
  const { data: session, status } = useSession()
  const [open, setOpen] = useState(false)
  const capability = useSpotlightCapability(open)
  const [query, setQuery] = useState("")
  const [customizing, setCustomizing] = useState(false)
  const [selection, setSelection] = useState<Pick<SearchResult, "type" | "id"> | null>(null)
  const [activeValue, setActiveValue] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const ready = status === "authenticated" && !session?.error && !isLoading
  const accessReady = ready && !isFetching
  const catalog = shortcutCatalog(accessReady ? permissions : undefined)
  const key = status === "authenticated" && !session?.error
    ? preferenceKey(session?.tenantId ?? "", session?.user?.id ?? "", session?.user?.role ?? "") : null
  const { prefs, update, writable } = useSpotlightPreferences(key, catalog, accessReady)
  const home = !query.trim()
  const suggestions = spotlightSuggestions(accessReady ? permissions : undefined, pathname, query)
  const { reviewCount, absenceCount, pendingEvaluationCount, unpaidFeeLineCount } = useSpotlightSuggestions({ open: open && capability.remoteEnabled && home && !customizing, ready: accessReady, permissions, userId: session?.user.id, role: session?.user.role, tenantId: session?.tenantId, accessToken: session?.accessToken })
  const favorites = home ? resolveShortcuts(prefs.favorites, catalog) : []
  const recent = home ? resolveShortcuts(prefs.recent.filter(id => !prefs.favorites.includes(id)), catalog) : []
  const shown = new Set([...favorites, ...recent].map(item => item.id))
  const pages = spotlightPages(accessReady ? permissions : undefined, query).filter(page => !shown.has(`page:${page.href}`))
  const actions = spotlightActions(accessReady ? permissions : undefined, query).filter(action => !shown.has(`action:${action.id}`))
  const tousClasses = accessReady && !home ? rankDestinations(permissions, query) : []
  const offers: RecordSearchOffer[] = accessReady && !home && capability.recordSearch !== "on" ? recordSearchOffers(permissions, query, tousClasses.map(entry => entry.score)) : []
  const directIntent = parseIntent(query)
  const conversationalIntent = directIntent ? null : interpretSchoolQuestion(query)
  const intent = directIntent ?? conversationalIntent
  const intentAllowed = !!intent && accessReady && canUseIntent(intent, permissions)
  const classIntent = intentAllowed && !!intent?.classQuery
  const remote = useSpotlightSearch({ query: intent ? (classIntent ? intent.classQuery ?? "" : "") : query, types: classIntent ? ["class"] : isReceiptQuery(query) ? ["receipt"] : isEventQuery(query) ? ["event"] : undefined, open: open && capability.remoteEnabled, permissions, ready: ready && !isFetching && !customizing, userId: session?.user.id, role: session?.user.role, tenantId: session?.tenantId, accessToken: session?.accessToken })
  const remoteResults = remote.enabled && !remote.isFetching && !remote.isError ? visibleSearchResults(remote.data?.results ?? [], permissions) : []
  const intentClasses = classIntent ? remoteResults.filter(item => item.type === "class") : []
  const results = intent ? [] : remoteResults
  const localIntentRoute = intentAllowed && intent ? intentRoute(intent, permissions) : null
  // L'action suggérée mène déjà là : la même page ne s'affiche pas deux fois.
  const ranked = tousClasses.filter(({ destination: d }) => (d.kind === "page" ? d.page.href : d.action.href) !== localIntentRoute)
  const selected = selection && results.find(item => item.type === selection.type && item.id === selection.id)
  const preview = useSpotlightPreview({
    item: selected || null, open: open && capability.remoteEnabled, ready: ready && !isFetching,
    permissions, userId: session?.user.id, role: session?.user.role,
    tenantId: session?.tenantId, accessToken: session?.accessToken,
  })
  const remoteEnabled = remote.enabled
  const pending = remote.waiting || (remoteEnabled && remote.isFetching)
  const failed = remoteEnabled && remote.isError
  // La première réponse est toujours sélectionnée : Entrée ouvre le meilleur résultat, dans l'ordre affiché.
  const firstValue = [
    ...favorites.map(item => item.id),
    ...recent.map(item => item.id),
    ...suggestions.map(item => item.id),
    ...(localIntentRoute ? ["intent-local"] : []),
    ...intentClasses.map(item => `intent-class-${item.id}`),
    ...SEARCH_GROUPS.flatMap(({ type }) => results.filter(item => item.type === type).map(item => `${type}-${item.id}`)),
    ...ranked.map(entry => rankedValue(entry.destination)),
    ...(home ? actions.map(action => `action-${action.id}`) : []),
    ...(home ? pages.map(page => page.href as string) : []),
    ...offers.map(offerValue),
  ][0] ?? ""
  // À chaque ouverture comme à chaque changement de liste, le premier résultat redevient la sélection.
  useEffect(() => { setActiveValue(firstValue) }, [firstValue, open])
  const openDestination = (destination: Destination) => openShortcut(destination.kind === "page" ? `page:${destination.page.href}` : `action:${destination.action.id}`)
  const changeOpen = (next: boolean) => {
    setOpen(next)
    if (!next) { setQuery(""); setSelection(null); setCustomizing(false) }
  }

  const openShortcut = (id: string) => {
    if (!accessReady) return
    const item = catalog.find(candidate => candidate.id === id)
    if (!item) return
    update(current => recordShortcut(current, id, catalog))
    changeOpen(false)
    router.push(item.href)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.repeat || event.isComposing || event.defaultPrevented) return
      // Ctrl+K ouvre la palette même depuis un champ de la page ; il la referme depuis la palette.
      event.preventDefault()
      setOpen(value => !value)
      setQuery("")
      setSelection(null)
      setCustomizing(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        {/* Sous le bureau : une icône de 44 px. Au bureau : le champ d'origine. */}
        <Button variant="outline" className="h-11 w-11 justify-center p-0 max-lg:border-0 max-lg:bg-transparent max-lg:shadow-none lg:w-full lg:max-w-72 lg:justify-start lg:gap-2 lg:px-3" aria-label="Rechercher dans KLASSCI">
          <Search className="h-4 w-4 shrink-0" />
          <span className="hidden min-w-0 flex-1 truncate text-left lg:block">Rechercher dans KLASSCI…</span>
          <kbd className="ml-auto hidden shrink-0 rounded border px-1 text-xs text-muted-foreground xl:inline">Ctrl / ⌘ K</kbd>
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-w-xl flex-col gap-3 overflow-hidden p-4 motion-reduce:animate-none max-sm:!inset-0 max-sm:!left-0 max-sm:!top-0 max-sm:data-[state=open]:!animate-none max-sm:data-[state=closed]:!animate-none max-sm:h-[100dvh] max-sm:max-h-[100dvh] max-sm:w-full max-sm:max-w-none max-sm:!translate-x-0 max-sm:!translate-y-0 max-sm:rounded-none max-sm:border-0 sm:p-6 [&>button:last-child]:flex [&>button:last-child]:h-11 [&>button:last-child]:w-11 [&>button:last-child]:items-center [&>button:last-child]:justify-center [&>button:last-child]:right-2 [&>button:last-child]:top-2">
        <DialogTitle className="pr-12">Spotlight</DialogTitle>
        <DialogDescription className="pr-12">{capability.recordSearch === "on" ? "Retrouvez vos pages et dossiers scolaires selon vos autorisations." :"Retrouvez les pages et actions autorisées. Les élèves et les reçus ne se cherchent pas ici."}</DialogDescription>
        {customizing && accessReady && writable ? (
          <SpotlightPreferences catalog={catalog} prefs={prefs}
            onToggle={id => update(current => changeFavorite(current, id, catalog))}
            onClear={() => update(current => ({ ...current, recent: [] }))}
            onBack={() => { setCustomizing(false); requestAnimationFrame(() => inputRef.current?.focus()) }}
          />
        ) : selected ? (
          <SpotlightPreview
            item={selected}
            data={preview.enabled && !preview.isFetching && !preview.isError ? preview.data : undefined}
            actions={accessReady ? contextualActions(selected, permissions) : []}
            onAction={action => {
              if (!accessReady || !preview.enabled || !preview.data || preview.isError || preview.isFetching) return
              const permitted = contextualActions(selected, permissions).find(candidate => candidate.id === action.id && candidate.href === action.href)
              if (!permitted) return
              changeOpen(false)
              router.push(permitted.href)
            }}
            pending={preview.isFetching}
            failed={preview.isError}
            onBack={() => { setSelection(null); requestAnimationFrame(() => inputRef.current?.focus()) }}
            onRetry={() => { if (preview.enabled) void preview.refetch() }}
            onOpen={() => {
              if (!preview.enabled || !preview.data || preview.isError || preview.isFetching) return
              changeOpen(false)
              router.push(searchResultRoute(selected))
            }}
          />
        ) : (
        <Command shouldFilter={false} value={activeValue} onValueChange={setActiveValue} className="min-h-0 flex-1 border sm:h-auto sm:flex-none">
          <CommandInput ref={inputRef} value={query} onValueChange={value => { setQuery(value); setSelection(null) }} maxLength={100} className="h-12 text-base sm:text-sm" placeholder={capability.recordSearch === "on" ? "Nom, matricule, classe, question…" : "Page, action ou question…"} aria-label="Rechercher dans KLASSCI" />
          <CommandList className="min-h-0 flex-1 max-sm:max-h-none sm:max-h-[55dvh]">
            {isLoading ? <p role="status" className="p-4 text-sm text-muted-foreground">Chargement des accès…</p> : (
              <>
                {!pending && !failed && !intent && results.length === 0 && suggestions.length === 0 && favorites.length === 0 && recent.length === 0 && actions.length === 0 && pages.length === 0 && ranked.length === 0 && offers.length === 0 && <CommandEmpty>{capability.recordSearch === "on" ? "Aucun résultat. Essayez un autre mot." :"Aucune page ni action ne correspond. Essayez « impayés », « encaisser » ou « bulletin »."}</CommandEmpty>}
                {([{ label: "Mes favoris", items: favorites, icon: Star }, { label: "Récents", items: recent, icon: History }]).map(({ label, items, icon: Icon }) =>
                  items.length > 0 && <CommandGroup key={label} heading={label}>
                    {items.map(item => (
                      <CommandItem key={item.id} value={item.id} className="min-h-12 gap-3 px-3" onSelect={() => openShortcut(item.id)}>
                        <Icon className="h-4 w-4 shrink-0 text-primary" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{item.label}</span>
                          <span className="block truncate text-xs text-muted-foreground">{item.description}</span>
                        </span>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
                {suggestions.length > 0 && <CommandGroup heading="À portée de main">
                  {suggestions.map(item => (
                    <CommandItem key={item.id} value={item.id} className="min-h-12 gap-3 px-3" onSelect={() => {
                      if (!accessReady) return
                      const permitted = spotlightSuggestions(permissions, pathname, query).find(candidate => candidate.id === item.id)
                      if (!permitted) return
                      changeOpen(false)
                      router.push(permitted.href)
                    }}>
                      <Zap className="h-4 w-4 shrink-0 text-primary" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{item.label}</span>
                        <span className="block truncate text-xs text-muted-foreground">{item.id === "suggest:enrollment-review" && reviewCount !== null ? reviewCountLabel(reviewCount) : item.id === "suggest:attendance-today" && absenceCount !== null ? absenceCountLabel(absenceCount) : item.id === "suggest:grades-todo" && pendingEvaluationCount !== null ? pendingEvaluationCountLabel(pendingEvaluationCount) : item.id === "suggest:balances" && unpaidFeeLineCount !== null ? unpaidFeeLineCountLabel(unpaidFeeLineCount) : item.description}</span>
                      </span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </CommandItem>
                  ))}
                </CommandGroup>}
                {intent && intentAllowed && <CommandGroup heading={conversationalIntent ? "Assistant de recherche · action proposée" : "Action suggérée"}>
                  {localIntentRoute && <CommandItem value="intent-local" className="min-h-12 gap-3 px-3" onSelect={() => {
                    const href = accessReady ? intentRoute(intent, permissions) : null
                    if (href) { changeOpen(false); router.push(href) }
                  }}>
                    <Zap className="h-4 w-4 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1 font-medium">{intentLabel(intent)}</span>
                    <ArrowUpRight className="h-4 w-4 shrink-0" />
                  </CommandItem>}
                  {intentClasses.map(item => <CommandItem key={item.id} value={`intent-class-${item.id}`} className="min-h-12 gap-3 px-3" onSelect={() => {
                    const href = accessReady && intentClasses.some(candidate => candidate.id === item.id) ? intentRoute(intent, permissions, item) : null
                    if (href) { changeOpen(false); router.push(href) }
                  }}>
                    <School className="h-4 w-4 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{intentLabel(intent)}</span>
                      <span className="block truncate text-xs text-muted-foreground">{item.label}</span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0" />
                  </CommandItem>)}
                </CommandGroup>}
                {intent && intentAllowed && classIntent && !pending && !failed && intentClasses.length === 0 &&
                  <p role="status" className="p-3 text-sm text-muted-foreground">Aucune classe trouvée ou recherche des dossiers désactivée. Choisissez une page ci-dessous ou reformulez.</p>}
                {intent && !intentAllowed && <p role="status" className="p-3 text-sm text-muted-foreground">Aucune action disponible pour cette recherche.</p>}
                {SEARCH_GROUPS.map(({ type, label, icon: Icon }) => {
                  const items = results.filter(item => item.type === type)
                  if (!items.length) return null
                  return (
                    <CommandGroup key={type} heading={label}>
                      {items.map(item => (
                        <CommandItem
                          key={`${type}-${item.id}`}
                          value={`${type}-${item.id}`}
                          className="min-h-12 gap-3 px-3"
                          onSelect={() => {
                            setSelection({ type: item.type, id: item.id })
                          }}
                        >
                          <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{item.label}</span>
                            {item.subtitle && <span className="block truncate text-xs text-muted-foreground">{item.subtitle}</span>}
                          </span>
                          <span className="shrink-0 text-xs text-muted-foreground">Aperçu</span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  )
                })}
                <SpotlightRankedGroups items={ranked} offers={offers} onSelect={openDestination} onOffer={offer => { changeOpen(false); router.push(offer.href) }} />
                {home && actions.length > 0 && <CommandGroup heading="Actions rapides">
                  {actions.map(action => (
                    <CommandItem key={action.id} value={`action-${action.id}`} className="min-h-12 gap-3 px-3" onSelect={() => {
                      if (!accessReady || !spotlightActions(permissions, query).some(candidate => candidate.id === action.id)) return
                      openShortcut(`action:${action.id}`)
                    }}>
                      <Zap className="h-4 w-4 shrink-0 text-primary" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{action.label}</span>
                        <span className="block truncate text-xs text-muted-foreground">{action.description}</span>
                      </span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </CommandItem>
                  ))}
                </CommandGroup>}
                {home && <CommandGroup heading="Pages">
                  {pages.map(page => {
                    const Icon = NAV_ICONS[page.iconName as NavIconName]
                    return (
                      <CommandItem key={page.href} value={page.href} className="min-h-12 gap-3 px-3" onSelect={() => {
                        openShortcut(`page:${page.href}`)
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
                </CommandGroup>}
              </>
            )}
          </CommandList>
        </Command>
        )}
        {!selected && !customizing && writable && <Button variant="ghost" className="min-h-11 shrink-0 self-start gap-2" onClick={() => setCustomizing(true)}><Settings2 /> Personnaliser Spotlight</Button>}
        {!selected && !customizing && pending && <p role="status" className="text-sm text-muted-foreground">Recherche des dossiers…</p>}
        {!selected && !customizing && failed && <div role="status" className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>Recherche des dossiers indisponible. Les pages restent accessibles.</span><Button variant="outline" size="sm" onClick={() => void remote.refetch()}>Réessayer</Button></div>}
        {!selected && !customizing && capability.recordSearch !== "on" && query.trim() && <p role="note" className="text-xs text-muted-foreground">Les élèves et les reçus ne sont pas recherchés ici : ouvrez leur liste pour les retrouver.</p>}
        {!selected && !customizing && <p className="hidden text-xs text-muted-foreground sm:block">↑ ↓ Naviguer · Entrée Sélectionner · Échap Fermer</p>}
      </DialogContent>
    </Dialog>
  )
}
