"use client"

import type { ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

/** Section repliable : le contenu reste monté, donc les valeurs saisies ne se perdent pas. */
export function FundingDisclosure({ id, title, hint, open, onToggle, children }: {
  id: string
  title: string
  hint?: string
  open: boolean
  onToggle: () => void
  children: ReactNode
}) {
  const titleId = `${id}-titre`
  const panelId = `${id}-contenu`
  return (
    <div className="rounded-lg border">
      <button id={titleId} type="button" aria-expanded={open} aria-controls={panelId} onClick={onToggle}
        className="flex h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="shrink-0">{title}</span>
        <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
          {hint && <span className="truncate font-normal">{hint}</span>}
          <ChevronDown aria-hidden className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")} />
        </span>
      </button>
      <div id={panelId} role="region" aria-labelledby={titleId} hidden={!open} className="space-y-4 border-t p-3">
        {children}
      </div>
    </div>
  )
}
