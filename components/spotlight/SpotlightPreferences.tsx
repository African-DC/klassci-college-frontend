"use client"

import { useEffect, useRef } from "react"
import { ArrowLeft, Star, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { MAX_FAVORITES, type Shortcut, type ShortcutPreferences } from "@/lib/spotlight/preferences"

export function SpotlightPreferences({ catalog, prefs, onToggle, onClear, onBack }: {
  catalog: readonly Shortcut[]
  prefs: ShortcutPreferences
  onToggle: (id: string) => void
  onClear: () => void
  onBack: () => void
}) {
  const back = useRef<HTMLButtonElement>(null)
  useEffect(() => { back.current?.focus() }, [])
  return (
    <section aria-label="Personnaliser Spotlight" className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
      <Button ref={back} variant="ghost" className="h-11 shrink-0 self-start px-2" onClick={onBack}>
        <ArrowLeft /> Retour à la recherche
      </Button>
      <div className="shrink-0 space-y-1">
        <h3 className="font-semibold">Mes favoris</h3>
        <p className="text-xs text-muted-foreground">{prefs.favorites.length}/{MAX_FAVORITES} raccourcis · Conservés dans cet onglet uniquement.</p>
      </div>
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto rounded-md border p-2 sm:max-h-[45dvh]">
        {catalog.map(item => {
          const pinned = prefs.favorites.includes(item.id)
          return (
            <Button key={item.id} variant="ghost" aria-pressed={pinned}
              aria-label={`${pinned ? "Retirer" : "Ajouter"} ${item.label} ${pinned ? "des favoris" : "aux favoris"}`}
              disabled={!pinned && prefs.favorites.length >= MAX_FAVORITES}
              onClick={() => onToggle(item.id)}
              className="h-auto min-h-11 w-full justify-start whitespace-normal text-left">
              <Star className={pinned ? "fill-primary text-primary" : "text-muted-foreground"} />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{item.label}</span>
                <span className="block text-xs text-muted-foreground">{item.description}</span>
              </span>
            </Button>
          )
        })}
      </div>
      <Button variant="outline" className="min-h-11 shrink-0" disabled={!prefs.recent.length} onClick={onClear}>
        <Trash2 /> Effacer les raccourcis récents
      </Button>
    </section>
  )
}
