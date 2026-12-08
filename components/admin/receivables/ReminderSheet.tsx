"use client"

import { Loader2, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { EXCLUSION_LABELS, type ReminderFilters, type ReminderPreview } from "@/lib/contracts/reminder"
import { useQueueReminders, useReminderPreview } from "@/lib/hooks/useReminders"
import { formatFcfa } from "@/lib/utils/money"
import { ReminderHistory } from "./ReminderHistory"

function Summary({ preview }: { preview: ReminderPreview }) {
  return (
    <>
      {preview.blocked && (
        <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Envoi impossible pour l&apos;instant. {preview.blocked}
        </p>
      )}
      <div className="rounded-xl border p-3 text-sm">
        <p className="text-base font-semibold">{preview.students} élève(s) à relancer</p>
        <p>{formatFcfa(preview.amount)} en retard</p>
        <p className="text-muted-foreground">{preview.emails} e-mail(s) · {preview.whatsapps} WhatsApp</p>
      </div>
      {preview.exclusions.length > 0 && (
        <section className="space-y-1 text-sm">
          <h3 className="font-semibold">Laissés de côté</h3>
          <ul>
            {preview.exclusions.map((item) => (
              <li key={item.reason} className="flex justify-between gap-3">
                <span>{EXCLUSION_LABELS[item.reason]}</span><span className="tabular-nums">{item.families}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {preview.sample && (
        <section className="space-y-1 text-sm">
          <h3 className="font-semibold">Exemple d&apos;e-mail</h3>
          <p className="whitespace-pre-line break-words rounded-xl bg-muted p-3">{preview.sample}</p>
        </section>
      )}
    </>
  )
}

/** Voir qui sera relancé, puis envoyer. Les filtres de la page s'appliquent. */
export function ReminderSheet({ filters, scopeLabel, onClose }: {
  filters: ReminderFilters
  scopeLabel: string
  onClose: () => void
}) {
  const { data, isError, error, isFetching, refetch } = useReminderPreview(filters)
  const queue = useQueueReminders()

  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose() }}>
      <SheetContent className="w-full space-y-5 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Relancer les familles</SheetTitle>
          <SheetDescription>{scopeLabel}</SheetDescription>
        </SheetHeader>
        {isError ? (
          <div role="alert" className="space-y-3 text-sm">
            <p>Impossible de préparer les relances. {error.message}</p>
            <Button variant="outline" className="h-11" onClick={() => void refetch()}>Réessayer</Button>
          </div>
        ) : data ? (
          <>
            <Summary preview={data} />
            <Button
              className="h-11 w-full"
              disabled={Boolean(data.blocked) || data.students === 0 || isFetching || queue.isPending}
              onClick={() => queue.mutate(filters)}
            >
              {queue.isPending ? <Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" /> : <Send aria-hidden="true" className="mr-2 h-4 w-4" />}
              Envoyer {data.emails + data.whatsapps} message(s)
            </Button>
            <p className="text-xs text-muted-foreground">
              Les messages partent aux heures réglées par l&apos;école, jamais le dimanche. Chaque
              situation est revérifiée juste avant : une famille qui vient de payer ne reçoit rien.
            </p>
          </>
        ) : (
          <div aria-label="Préparation des relances" className="space-y-3"><Skeleton className="h-24 rounded-xl" /><Skeleton className="h-24 rounded-xl" /></div>
        )}
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Dernières relances de l&apos;école</h3>
          <ReminderHistory />
        </section>
      </SheetContent>
    </Sheet>
  )
}
