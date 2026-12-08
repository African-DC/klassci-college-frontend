import type { ArchiveEntry } from "@/lib/contracts/archive"
import { formaterSuppressionAuto } from "@/lib/utils/corbeille"
import { cn } from "@/lib/utils"

interface ArchiveFateProps {
  entry: ArchiveEntry
  className?: string
}

/**
 * Ce que la corbeille fera de la fiche. Une raison de la garder l'emporte sur la
 * date de suppression : le serveur ne programme rien pour un dossier qu'il garde.
 * Sans l'un ni l'autre (serveur ancien), rien ne s'affiche.
 */
export function ArchiveFate({ entry, className }: ArchiveFateProps) {
  // `||` et non `??` : une raison vide ne doit pas masquer la date de suppression.
  const texte = entry.kept_reason || formaterSuppressionAuto(entry.auto_delete_at)
  if (!texte) return null
  return <p className={cn("text-xs text-muted-foreground", className)}>{texte}</p>
}
