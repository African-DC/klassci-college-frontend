"use client"

import { TriangleAlert } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useBrouillonUrl } from "@/lib/hooks/useBrouillonUrl"
import type { PaymentJournal } from "@/lib/hooks/usePaymentFilters"
import { buildAccountingScope, isValidAccountingDate, scopeTitle, type PaymentScope } from "@/lib/payment-accounting-scope"
import { LIBELLE_PERIMETRE, PERIMETRES as PERIMETRES_ORDRE } from "@/lib/payment-journal-url"
import type { AcademicYear } from "@/lib/contracts/academic-year"

interface PaymentsScopeFieldsProps {
  journal: PaymentJournal
  years: AcademicYear[] | undefined
  academicYearId: number | undefined
}

const PERIMETRES = PERIMETRES_ORDRE.map((value) => ({ value, label: LIBELLE_PERIMETRE[value] }))

/**
 * Le périmètre comptable et l'année, dans la feuille « Filtres ». Ils
 * décident de tout le reste : un écran qui suit une autre année que la
 * sienne fausse ses totaux sans le dire.
 */
export function PaymentsScopeFields({ journal, years, academicYearId }: PaymentsScopeFieldsProps) {
  const { scope, accountingDate, filters, setPerimetre, setAnnee, setJourComptable, setFiltre } = journal
  const [jour, setJour] = useBrouillonUrl(accountingDate, (valeur) => {
    if (isValidAccountingDate(valeur)) setJourComptable(valeur)
  })
  const jourValide = isValidAccountingDate(jour)
  const selected = years?.find((y) => y.id === academicYearId)
  const horsAnneeEnCours = !!selected && !selected.is_current
  const periode = buildAccountingScope(scope, academicYearId, accountingDate)

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="payments-scope">Périmètre comptable</Label>
        <Select value={scope} onValueChange={(valeur) => setPerimetre(valeur as PaymentScope)}>
          <SelectTrigger id="payments-scope" className="h-11 w-full" aria-label="Choisir le périmètre des paiements">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERIMETRES.map((p) => (
              <SelectItem key={p.value} value={p.value} className="min-h-11">{p.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(scope === "date" || scope === "week") && (
          <div className="pt-1.5">
            <Input
              type="date"
              aria-label={scope === "week" ? "Choisir une date dans la semaine" : "Choisir la date"}
              value={jour}
              onChange={(e) => setJour(e.target.value)}
              className="h-11 w-full"
            />
          </div>
        )}
        <p role="status" className="text-xs leading-relaxed text-muted-foreground">
          {scopeTitle[scope]}
          {scope === "week" ? ` · semaine du ${periode.date_from?.slice(0, 10) ?? "—"} au ${periode.date_to?.slice(0, 10) ?? "—"}` : scope === "date" ? ` · ${accountingDate}` : ""}.
          {" "}Le journal, les totaux de caisse et les exports respectent ce périmètre.
        </p>
        {!jourValide && (
          <p role="alert" className="text-xs font-medium text-destructive">
            Sélectionnez une date valide : la liste garde le dernier jour choisi.
          </p>
        )}
      </div>

      {scope === "current_year" && (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="payments-academic-year">Année scolaire</Label>
            <Select
              value={academicYearId ? String(academicYearId) : undefined}
              onValueChange={(valeur) => setAnnee(Number(valeur))}
              disabled={!years?.length}
            >
              <SelectTrigger id="payments-academic-year" className="h-11 w-full" aria-label="Année scolaire">
                <SelectValue placeholder="Aucune année scolaire" />
              </SelectTrigger>
              <SelectContent>
                {(years ?? []).map((year) => (
                  <SelectItem key={year.id} value={String(year.id)} className="min-h-11">
                    {year.name}{year.is_current ? " (en cours)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {horsAnneeEnCours ? (
              <p role="status" className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium leading-snug text-amber-700 dark:text-amber-300">
                <TriangleAlert className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Ce n’est pas l’année en cours. Les totaux et le journal ne parlent plus de l’exercice actuel.</span>
              </p>
            ) : (
              <p className="text-xs leading-snug text-muted-foreground">
                Liste, bandeau et exports portent sur cette année. Un encaissement d’une autre année n’y figure pas.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Période</Label>
            <div className="flex items-center gap-2">
              <Input
                type="date"
                aria-label="Période, du"
                value={filters.dateFrom}
                onChange={(e) => setFiltre("dateFrom", e.target.value, { historique: false })}
                className="h-11 min-w-0 flex-1"
              />
              <span className="text-xs text-muted-foreground">au</span>
              <Input
                type="date"
                aria-label="Période, au"
                value={filters.dateTo}
                onChange={(e) => setFiltre("dateTo", e.target.value, { historique: false })}
                className="h-11 min-w-0 flex-1"
              />
            </div>
          </div>
        </>
      )}
    </div>
  )
}
