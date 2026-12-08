"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { frenchDate } from "@/lib/contracts/collection"
import { REMINDER_STATUS_LABELS } from "@/lib/contracts/reminder"
import { useReminderList } from "@/lib/hooks/useReminders"
import { formatFcfa } from "@/lib/utils/money"

/** Les vingt dernières relances, d'une famille ou de toute l'école. */
export function ReminderHistory({ studentId }: { studentId?: number }) {
  const { data, isError, refetch } = useReminderList(studentId)
  if (isError) {
    return (
      <div role="alert" className="space-y-2 text-sm">
        <p>Impossible de lire les relances.</p>
        <Button variant="outline" className="h-11" onClick={() => void refetch()}>Réessayer</Button>
      </div>
    )
  }
  if (!data) return <Skeleton className="h-20 rounded-xl" />
  if (data.items.length === 0) return <p className="text-sm text-muted-foreground">Aucune relance envoyée.</p>

  return (
    <ul className="divide-y rounded-xl border">
      {data.items.map((item) => (
        <li key={item.id} className="space-y-1 p-3 text-sm">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 break-words font-medium">{studentId ? item.parent_name : item.student_name}</p>
            <Badge variant={item.status === "failed" ? "destructive" : "secondary"} className="shrink-0">
              {REMINDER_STATUS_LABELS[item.status]}
            </Badge>
          </div>
          <p>{formatFcfa(item.amount)} · {item.channel === "email" ? "E-mail" : "WhatsApp"}{studentId ? "" : ` à ${item.parent_name}`}</p>
          {item.outcome && <p className="text-muted-foreground">{item.outcome}</p>}
          <p className="text-xs text-muted-foreground">{frenchDate(item.created_at)}{item.automatic ? " · Automatique" : ""}</p>
        </li>
      ))}
    </ul>
  )
}
