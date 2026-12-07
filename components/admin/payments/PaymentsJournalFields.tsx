"use client"

import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { FundingOrganizationSelect } from "@/components/admin/payments/FundingOrganizationSelect"
import { JournalDimensionSelect } from "@/components/admin/payments/JournalDimensionSelect"
import type { PaymentJournal } from "@/lib/hooks/usePaymentFilters"
import { ALL_PAYMENT_METHODS, paymentMethodLabel } from "@/lib/payment-methods"
import type { FeeCategory } from "@/lib/contracts/fee"

interface PaymentsJournalFieldsProps {
  journal: PaymentJournal
  feeCategories: FeeCategory[] | undefined
  cashiers: { id: number; name: string }[] | undefined
  /** Un guichet unique n'a personne à distinguer : le filtre n'apparaît pas. */
  showCashier: boolean
  /** Année sur laquelle proposer classes et élèves ; absente sur « toutes années ». */
  academicYearId: number | undefined
  linkedYearOnly: boolean
}

/**
 * Les filtres de nature d'un versement : moyen, financeur, classe, élève,
 * catégorie, encaisseur. Chacun se règle et se retire seul.
 */
export function PaymentsJournalFields({
  journal,
  feeCategories,
  cashiers,
  showCashier,
  academicYearId,
  linkedYearOnly,
}: PaymentsJournalFieldsProps) {
  const { filters, setFiltre } = journal
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="payments-method">Moyen de paiement</Label>
        <Select value={filters.method ?? "all"} onValueChange={(v) => setFiltre("method", v === "all" ? undefined : (v as typeof filters.method))}>
          <SelectTrigger id="payments-method" className="h-11 w-full">
            <SelectValue placeholder="Méthode" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes méthodes</SelectItem>
            {/* L'historique garde « Mobile Money » : sans lui, les versements anciens disparaîtraient du filtre. */}
            {ALL_PAYMENT_METHODS.map((m) => (
              <SelectItem key={m} value={m}>{paymentMethodLabel(m)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label>Organisme financeur</Label>
        <div className="flex items-center gap-1">
          <div className="min-w-0 flex-1">
            <FundingOrganizationSelect
              historical
              value={filters.fundingOrganization ?? null}
              onChange={(id) => setFiltre("fundingOrganization", id)}
              aria-label="Filtrer par organisme financeur"
            />
          </div>
          {filters.fundingOrganization != null && (
            <Button type="button" variant="ghost" size="icon" className="h-11 w-11" aria-label="Effacer le filtre financeur" onClick={() => setFiltre("fundingOrganization", undefined)}>
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Classe</Label>
        <JournalDimensionSelect
          kind="classes"
          value={filters.classId}
          onChange={(id) => setFiltre("classId", id)}
          academicYearId={academicYearId}
          linkedYearOnly={linkedYearOnly}
        />
      </div>

      <div className="space-y-1.5">
        <Label>Élève</Label>
        <JournalDimensionSelect
          kind="students"
          value={filters.studentId}
          onChange={(id) => setFiltre("studentId", id)}
          classId={filters.classId}
          academicYearId={academicYearId}
          linkedYearOnly={linkedYearOnly}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="payments-category">Catégorie de frais</Label>
        <Select value={filters.category != null ? String(filters.category) : "all"} onValueChange={(v) => setFiltre("category", v === "all" ? undefined : Number(v))}>
          <SelectTrigger id="payments-category" className="h-11 w-full">
            <SelectValue placeholder="Catégorie" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes catégories</SelectItem>
            {feeCategories?.map((cat) => (
              <SelectItem key={cat.id} value={cat.id.toString()}>{cat.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {showCashier && (
        <div className="space-y-1.5">
          <Label htmlFor="payments-cashier">Encaissé par</Label>
          <Select value={filters.cashier != null ? String(filters.cashier) : "all"} onValueChange={(v) => setFiltre("cashier", v === "all" ? undefined : Number(v))}>
            <SelectTrigger id="payments-cashier" className="h-11 w-full">
              <SelectValue placeholder="Encaissé par" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les caisses</SelectItem>
              {cashiers?.map((cashier) => (
                <SelectItem key={cashier.id} value={cashier.id.toString()}>{cashier.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  )
}
