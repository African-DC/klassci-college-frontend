"use client"

import { useState } from "react"
import { Save, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import type { TrashRetentionUpdate } from "@/lib/contracts/archive"
import { useTrashRetention, useUpdateTrashRetention } from "@/lib/hooks/useArchive"
import { usePermissions } from "@/lib/hooks/usePermissions"

/** Trois mois : le choix retenu quand l'établissement n'en a pas fixé. */
const DELAI_PAR_DEFAUT = 90

const CHOIX = [
  { valeur: "never", libelle: "Jamais" },
  { valeur: "30", libelle: "30 jours" },
  { valeur: "90", libelle: "3 mois (par défaut)" },
  { valeur: "180", libelle: "6 mois" },
  { valeur: "365", libelle: "1 an" },
]

function valeurDe(jours: number | null | undefined): string {
  if (jours === null) return "never"
  return String(jours ?? DELAI_PAR_DEFAUT)
}

/** `null` pour « jamais », sinon le nombre de jours, tel que le serveur l'attend. */
function joursDe(valeur: string): TrashRetentionUpdate["trash_retention_days"] {
  if (valeur === "never") return null
  return Number(valeur) as 30 | 90 | 180 | 365
}

export function TrashRetentionSection() {
  const { has } = usePermissions()
  const { data, isLoading, isError } = useTrashRetention()
  // Le serveur n'accepte la modification qu'avec la suppression définitive, qui est
  // réservée à la direction : sans ce droit, le réglage se lit mais ne se change pas.
  const peutModifier = has("archive:purge")

  return (
    <Card className="border-0 shadow-sm ring-1 ring-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Trash2 className="size-5 text-primary" aria-hidden />
          Corbeille
        </CardTitle>
        <CardDescription>
          Les dossiers liés à des paiements, des notes ou des documents ne sont jamais supprimés
          automatiquement.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-11 w-full sm:max-w-xs" />
        ) : isError || !data ? (
          <p className="text-sm text-muted-foreground">
            Le délai de la corbeille ne peut pas être lu pour le moment.
          </p>
        ) : (
          <DelaiCorbeille
            key={valeurDe(data.trash_retention_days)}
            jours={data.trash_retention_days}
            peutModifier={peutModifier}
          />
        )}
      </CardContent>
    </Card>
  )
}

function DelaiCorbeille({
  jours,
  peutModifier,
}: {
  jours: number | null | undefined
  peutModifier: boolean
}) {
  const enregistre = valeurDe(jours)
  const [valeur, setValeur] = useState(enregistre)
  const update = useUpdateTrashRetention()

  return (
    <div className="space-y-4">
      <div className="space-y-2 sm:max-w-xs">
        <Label htmlFor="delai-corbeille">Vider la corbeille automatiquement</Label>
        <Select
          value={valeur}
          onValueChange={setValeur}
          disabled={!peutModifier || update.isPending}
        >
          <SelectTrigger id="delai-corbeille" className="h-11 sm:h-10">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CHOIX.map((choix) => (
              <SelectItem key={choix.valeur} value={choix.valeur}>
                {choix.libelle}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {peutModifier ? (
        <div className="flex justify-end">
          <Button
            type="button"
            className="h-11 sm:h-10"
            disabled={update.isPending || valeur === enregistre}
            onClick={() => update.mutate({ trash_retention_days: joursDe(valeur) })}
          >
            <Save className="mr-2 size-4" aria-hidden />
            {update.isPending ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Lecture seule : réservé à la direction.</p>
      )}
    </div>
  )
}
