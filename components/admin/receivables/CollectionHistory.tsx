"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CHANNEL_LABELS, PROMISE_LABELS, frenchDate, type CollectionEvent } from "@/lib/contracts/collection"
import { useCloseCollectionEvent } from "@/lib/hooks/useCollection"
import { formatFcfa } from "@/lib/utils/money"

function title(event: CollectionEvent): string {
  if (event.kind === "promise") return `Promesse de ${formatFcfa(event.amount ?? 0)} pour le ${frenchDate(event.due_on ?? "")}`
  if (event.kind === "dispute") return event.closed_at ? "Contestation réglée" : "Contestation en cours"
  return event.channel ? CHANNEL_LABELS[event.channel] : "Échange"
}

export function CollectionHistory({ events }: { events: CollectionEvent[] }) {
  const close = useCloseCollectionEvent()
  if (events.length === 0) return <p className="text-sm text-muted-foreground">Aucun échange consigné pour l&apos;instant.</p>

  return (
    <ol className="divide-y rounded-xl border">
      {events.map((event) => {
        const closable = !event.closed_at && (event.kind === "dispute" || event.promise_state === "open")
        return (
          <li key={event.id} className="space-y-1 p-3 text-sm">
            <div className="flex items-start justify-between gap-2">
              <p className="font-medium">{title(event)}</p>
              {event.promise_state && (
                <Badge variant={event.promise_state === "broken" ? "destructive" : "secondary"} className="shrink-0">
                  {PROMISE_LABELS[event.promise_state]}
                </Badge>
              )}
            </div>
            {event.note && <p className="whitespace-pre-line break-words">{event.note}</p>}
            {event.kind === "contact" && event.due_on && <p>À rappeler le {frenchDate(event.due_on)}</p>}
            <p className="break-words text-xs text-muted-foreground">
              {frenchDate(event.created_at)}{event.author ? ` · ${event.author}` : ""}
            </p>
            {closable && (
              <Button variant="outline" className="h-11" disabled={close.isPending} onClick={() => close.mutate(event.id)}>
                {event.kind === "dispute" ? "Marquer comme réglée" : "Retirer la promesse"}
              </Button>
            )}
          </li>
        )
      })}
    </ol>
  )
}
