"use client"

import { ChevronRight, Trash2 } from "lucide-react"
import Link from "next/link"
import type { Route } from "next"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * Item de liste mobile minimal pour une entité (élève, enseignant, classe...).
 *
 * Persona-first (Mme Diallo, Itel S661, plein soleil) : pas de card volumineuse,
 * pas d'actions inline. Juste 4 infos visuelles + tap → fiche. Édition / suppression
 * se font depuis la fiche, pas la liste, pour éviter les fausses manipulations.
 *
 * Réutilisable sur /admin/teachers, /staff, /parents, /classes, etc. — d'où sa
 * place dans `components/shared/`.
 */
export interface MobileEntityListItemProps {
  href: string
  avatar: ReactNode
  primary: ReactNode
  secondary?: ReactNode
  status?: ReactNode
  className?: string
  /** Présent pour une fiche qui passe par la corbeille : bouton « Supprimer » à côté. */
  onSupprimer?: () => void
  /** Nom lu par les lecteurs d'écran, par exemple « Supprimer Aminata Traoré ». */
  libelleSuppression?: string
}

export function MobileEntityListItem({
  href,
  avatar,
  primary,
  secondary,
  status,
  className,
  onSupprimer,
  libelleSuppression,
}: MobileEntityListItemProps) {
  const lien = (
    <Link
      href={href as Route}
      className={cn(
        "flex items-center gap-3 rounded-lg border bg-card px-3 py-3 transition-colors",
        "hover:bg-accent/40 active:bg-accent/60",
        className,
      )}
    >
      <div className="shrink-0">{avatar}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium leading-tight">{primary}</span>
        </div>
        {secondary ? (
          <div className="mt-0.5 truncate text-xs text-muted-foreground">{secondary}</div>
        ) : null}
      </div>
      {status ? <div className="shrink-0">{status}</div> : null}
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  )

  if (!onSupprimer) return lien

  // Le bouton n'est pas imbriqué dans le lien : un bouton dans une ancre n'est
  // pas valide, et le toucher ouvrirait la fiche au lieu de demander la suppression.
  return (
    <div className="flex items-stretch gap-2">
      <div className="min-w-0 flex-1">{lien}</div>
      <button
        type="button"
        onClick={onSupprimer}
        aria-label={libelleSuppression ?? "Supprimer"}
        className="flex h-auto min-h-11 w-11 shrink-0 items-center justify-center rounded-lg border bg-card text-destructive transition-colors hover:bg-destructive/10"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  )
}
