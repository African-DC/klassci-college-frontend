"use client"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { PaymentsJournalFields } from "@/components/admin/payments/PaymentsJournalFields"
import { PaymentsScopeFields } from "@/components/admin/payments/PaymentsScopeFields"
import type { PaymentJournal } from "@/lib/hooks/usePaymentFilters"
import type { FeeCategory } from "@/lib/contracts/fee"
import type { AcademicYear } from "@/lib/contracts/academic-year"

interface PaymentsFilterSheetProps {
  open: boolean
  onOpenChange: (ouvert: boolean) => void
  journal: PaymentJournal
  feeCategories: FeeCategory[] | undefined
  cashiers: { id: number; name: string }[] | undefined
  showCashier: boolean
  years: AcademicYear[] | undefined
  academicYearId: number | undefined
  /** Le nombre de versements de la liste : c'est lui que le bouton annonce. */
  total: number | undefined
}

/** « Voir 1 paiement », « Voir 50 paiements », ou sans nombre tant qu'il n'est pas connu. */
export function libelleVoir(total: number | undefined): string {
  if (total === undefined) return "Voir les paiements"
  return `Voir ${total} paiement${total > 1 ? "s" : ""}`
}

/**
 * La feuille « Filtres » : périmètre et année, puis les filtres de versement.
 * Chaque réglage s'applique tout de suite à la liste derrière la feuille ; le
 * bouton « Voir » ne fait que la refermer, avec le nombre qu'elle annonce.
 */
export function PaymentsFilterSheet({
  open,
  onOpenChange,
  journal,
  feeCategories,
  cashiers,
  showCashier,
  years,
  academicYearId,
  total,
}: PaymentsFilterSheetProps) {
  const allYears = journal.scope !== "current_year"
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="space-y-1 border-b p-4 pr-12 text-left">
          <SheetTitle>Filtres des paiements</SheetTitle>
          <SheetDescription>Chaque choix s’applique tout de suite à la liste.</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-7 overflow-y-auto p-4">
          <section aria-labelledby="filtres-periode" className="space-y-3">
            <h3 id="filtres-periode" className="text-sm font-semibold">Période et année</h3>
            <PaymentsScopeFields journal={journal} years={years} academicYearId={academicYearId} />
          </section>

          <section aria-labelledby="filtres-versements" className="space-y-3">
            <h3 id="filtres-versements" className="text-sm font-semibold">Versements</h3>
            <PaymentsJournalFields
              journal={journal}
              feeCategories={feeCategories}
              cashiers={cashiers}
              showCashier={showCashier}
              academicYearId={allYears ? undefined : academicYearId}
              linkedYearOnly={!allYears}
            />
          </section>
        </div>

        <SheetFooter className="flex-row gap-2 border-t p-4">
          <Button type="button" variant="outline" className="h-11 flex-1" onClick={journal.resetFeuille}>
            Réinitialiser
          </Button>
          <Button type="button" className="h-11 flex-[2]" onClick={() => onOpenChange(false)}>
            {libelleVoir(total)}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
