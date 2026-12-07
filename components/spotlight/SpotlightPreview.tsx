"use client"

import { useEffect, useRef } from "react"
import { ArrowLeft, ArrowUpRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { SpotlightAction } from "@/lib/spotlight/actions"
import type { SearchPreview, SearchResult } from "@/lib/contracts/search"

const LABELS = {
  student: "Élève",
  class: "Classe",
  teacher: "Enseignant",
  parent: "Parent / tuteur",
  enrollment: "Inscription",
  receipt: "Reçu de versement",
  event: "Événement récurrent",
} as const

export function SpotlightPreview({ item, data, pending, failed, actions = [], onAction, onBack, onRetry, onOpen }: {
  item: SearchResult
  data?: SearchPreview
  pending: boolean
  failed: boolean
  actions?: readonly SpotlightAction[]
  onAction?: (action: SpotlightAction) => void
  onBack: () => void
  onRetry: () => void
  onOpen: () => void
}) {
  const back = useRef<HTMLButtonElement>(null)
  useEffect(() => { back.current?.focus() }, [])
  const valid = !failed && !pending && data?.id === item.id && data.type === item.type
  return (
    <section aria-label="Aperçu du dossier" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto rounded-lg border p-3">
      <Button ref={back} variant="ghost" className="h-11 self-start gap-2 px-2" onClick={onBack}>
        <ArrowLeft className="h-4 w-4" /> Retour aux résultats
      </Button>
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{LABELS[item.type]}</p>
        <h3 className="mt-1 break-words text-lg font-semibold">{valid ? data.label : "Aperçu du dossier"}</h3>
      </div>
      {pending && <p role="status" className="text-sm text-muted-foreground">Chargement de l’aperçu…</p>}
      {failed && <div role="status" className="space-y-2 text-sm">
        <p>Aperçu indisponible ou accès retiré.</p>
        <Button variant="outline" onClick={onRetry}>Réessayer</Button>
      </div>}
      {valid && (
        <>
          {data.fields.length > 0 ? (
            <dl className="space-y-2 rounded-md bg-muted/40 p-3 text-sm">
              {data.fields.map(field => (
                <div key={field.label} className="space-y-1">
                  <dt className="text-muted-foreground">{field.label}</dt>
                  <dd className="break-words font-medium">{field.value}</dd>
                </div>
              ))}
            </dl>
          ) : <p className="text-sm text-muted-foreground">Consultez la fiche pour plus de détails.</p>}
          {onAction && actions.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Actions rapides</p>
              {actions.map(action => (
                <Button key={action.id} variant="outline" className="h-auto min-h-11 w-full justify-start whitespace-normal text-left" onClick={() => onAction(action)}>
                  <span className="min-w-0">
                    <span className="block font-medium">{action.label}</span>
                    <span className="block text-xs text-muted-foreground">{action.description}</span>
                  </span>
                </Button>
              ))}
            </div>
          )}
          <Button className="mt-auto min-h-11 w-full gap-2" onClick={onOpen}>
            {item.type === "receipt" ? "Ouvrir le reçu" : item.type === "event" ? "Ouvrir l’emploi du temps" : "Ouvrir la fiche"} <ArrowUpRight className="h-4 w-4" />
          </Button>
        </>
      )}
    </section>
  )
}
