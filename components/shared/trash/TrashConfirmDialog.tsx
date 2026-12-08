"use client"

import { useEffect, useId, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

interface TrashConfirmDialogProps {
  /** Nom de la personne ou de la fiche visée. `null` ferme le dialogue. */
  nom: string | null
  isPending?: boolean
  onClose: () => void
  /** Le motif est `undefined` quand il est laissé vide. */
  onConfirm: (reason: string | undefined) => void
}

/**
 * Suppression d'une fiche qui part à la corbeille. Pas de maintien : le geste se
 * répare, et la confirmation reste courte. Le motif est facultatif et replié.
 */
export function TrashConfirmDialog({ nom, isPending = false, onClose, onConfirm }: TrashConfirmDialogProps) {
  const ouvert = nom !== null
  const [motifOuvert, setMotifOuvert] = useState(false)
  const [motif, setMotif] = useState("")
  const motifId = useId()

  // Un nouveau dialogue repart propre : pas de motif de la fiche précédente.
  useEffect(() => {
    if (!ouvert) {
      setMotif("")
      setMotifOuvert(false)
    }
  }, [ouvert])

  return (
    <Dialog open={ouvert} onOpenChange={(valeur) => !valeur && !isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Supprimer {nom} ?</DialogTitle>
          <DialogDescription>Le dossier va dans la corbeille. Vous pourrez le restaurer.</DialogDescription>
        </DialogHeader>

        {motifOuvert ? (
          <div className="space-y-2">
            <Label htmlFor={motifId}>Motif (facultatif)</Label>
            <Textarea
              id={motifId}
              rows={3}
              value={motif}
              onChange={(event) => setMotif(event.target.value)}
              disabled={isPending}
            />
          </div>
        ) : (
          <button
            type="button"
            className="min-h-11 self-start text-sm font-medium text-primary underline-offset-4 hover:underline sm:min-h-9"
            aria-expanded={false}
            onClick={() => setMotifOuvert(true)}
          >
            Ajouter un motif (facultatif)
          </button>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" className="h-11 sm:h-9" disabled={isPending} onClick={onClose}>
            Annuler
          </Button>
          <Button
            variant="destructive"
            className="h-11 sm:h-9"
            disabled={isPending}
            onClick={() => onConfirm(motif.trim() || undefined)}
          >
            Supprimer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
