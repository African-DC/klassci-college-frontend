"use client"

import { useCallback, useState } from "react"
import { usePaymentDecisions } from "@/lib/hooks/usePaymentDecisions"
import { usePaymentsJournal } from "@/lib/hooks/usePaymentsJournal"
import { usePaymentsExports } from "@/lib/hooks/usePaymentsExports"
import { usePaymentReceiptPreview } from "@/lib/hooks/usePaymentReceiptPreview"
import { todayLocal } from "@/lib/payment-accounting-scope"
import type { PaymentStatus } from "@/lib/contracts/payment"
import { PaymentCreateWizard } from "./PaymentCreateWizard"
import { PaymentConfirmDialog } from "@/components/admin/payments/PaymentConfirmDialog"
import { PaymentReceiptDialog } from "@/components/admin/payments/PaymentReceiptDialog"
import { PaymentsHero } from "@/components/admin/payments/PaymentsHero"
import { PaymentsExportMenu } from "@/components/admin/payments/PaymentsExportMenu"
import { PaymentsToolbar } from "@/components/admin/payments/PaymentsToolbar"
import { PaymentsActiveChips } from "@/components/admin/payments/PaymentsActiveChips"
import { PaymentsList } from "@/components/admin/payments/PaymentsList"
import { PaymentsFilterSheet } from "@/components/admin/payments/PaymentsFilterSheet"
import { PaymentsFundingSheet } from "@/components/admin/payments/PaymentsFundingSheet"

/**
 * Le journal des versements : la liste d'abord, et tout le reste en périphérie.
 *
 * L'en-tête reste compact ; la barre d'outils ne porte que la recherche, le
 * statut, les filtres et les prises en charge. Le reste vit dans une feuille,
 * et chaque restriction en vigueur se voit sur une puce. État, requêtes et
 * dérivés sont dans `usePaymentsJournal` ; cet écran ne fait que les composer.
 */
export function PaymentsPageClient() {
  const { canCheckFunding, confirmAction, setConfirmAction, handleConfirmAction, busy } = usePaymentDecisions()
  const [createOpen, setCreateOpen] = useState(false)
  const [filtresOuverts, setFiltresOuverts] = useState(false)
  const [financementOuvert, setFinancementOuvert] = useState(false)

  const j = usePaymentsJournal()
  const { journal } = j
  const exports = usePaymentsExports({
    pret: j.scopeReady,
    params: j.scopedParams,
    jourBordereau: j.scope === "today" ? todayLocal() : j.accountingDate,
  })
  const recu = usePaymentReceiptPreview()

  const commitRecherche = useCallback(
    (valeur: string) => journal.setFiltre("search", valeur, { historique: false }),
    [journal.setFiltre],
  )

  function choisirOrganisme(organisme: { id: number; name: string }) {
    journal.setFiltre("fundingOrganization", organisme.id)
    setFinancementOuvert(false)
  }

  const { filters, scope } = journal
  const bordereauDuJour = scope === "today" || scope === "date"
  const listeVide = !j.scopeReady || j.payments.length === 0
  const requeteFinancement = j.financement

  return (
    <div className="space-y-4 sm:space-y-5">
      <PaymentsHero
        subtitle={j.sousTitre}
        kpis={j.indicateurs}
        onNouveauPaiement={() => setCreateOpen(true)}
        exporter={
          <PaymentsExportMenu
            desactive={listeVide}
            enCours={exports.exporting}
            onExporter={exports.exporter}
            onApercu={exports.apercu}
            bordereau={bordereauDuJour
              ? {
                  libelle: scope === "today" ? "Bordereau du jour" : "Bordereau du jour choisi",
                  onBordereau: exports.bordereau,
                  desactive: j.filtre || !j.scopeReady || exports.exporting !== null,
                }
              : undefined}
          />
        }
      />

      <PaymentsToolbar
        recherche={filters.search}
        onRecherche={commitRecherche}
        statut={filters.status ?? "all"}
        onStatut={(valeur) => journal.setFiltre("status", valeur as PaymentStatus | undefined)}
        nombreFiltres={j.nombreFiltres}
        onOuvrirFiltres={() => setFiltresOuverts(true)}
        financement={j.scopeReady && (requeteFinancement.isError || j.organismes.length > 0)
          ? { nombre: requeteFinancement.data ? j.organismes.length : undefined, onOuvrir: () => setFinancementOuvert(true) }
          : undefined}
      />

      <PaymentsActiveChips puces={j.puces} onRetirer={journal.retirer} onTout={journal.reset} />

      {filters.category && (
        <p role="note" className="text-xs text-muted-foreground">
          Filtre catégorie actif : les totaux ne comptent que la part de cette catégorie. La liste et le CSV gardent les versements entiers.
        </p>
      )}

      <PaymentsList
        perimetre={j.perimetre}
        payments={j.payments}
        enChargement={j.liste.isLoading}
        erreur={j.liste.isError && j.scopeReady ? { error: j.liste.error, onRetry: () => void j.liste.refetch() } : undefined}
        filtre={j.filtre}
        horsDefaut={scope !== "current_year"}
        onReinitialiser={journal.reset}
        downloadingId={recu.downloadingId}
        onPreviewReceipt={recu.handlePreviewReceipt}
        onValidate={(p) => setConfirmAction({ type: "validate", payment: p })}
        onCancel={(p) => setConfirmAction({ type: "cancel", payment: p })}
        mayCheckFunding={canCheckFunding}
      />

      {/* La sentinelle : charger la suite en approchant du bas, plutôt que d'obliger à viser un numéro de page. */}
      <div ref={j.sentinelle} aria-hidden="true" className="h-px" />

      {j.payments.length > 0 && (
        <div className="pb-2 text-center text-xs text-muted-foreground">
          {j.liste.isFetchingNextPage
            ? "Chargement…"
            : j.liste.hasNextPage
              ? `${j.payments.length} sur ${j.total ?? "…"} versements`
              : `${j.payments.length} versement(s), tout est affiché`}
        </div>
      )}

      <PaymentsFilterSheet
        open={filtresOuverts}
        onOpenChange={setFiltresOuverts}
        journal={journal}
        feeCategories={j.feeCategories}
        cashiers={j.cashiers}
        showCashier={(j.cashiers?.length ?? 0) > 1}
        years={j.years}
        academicYearId={j.academicYearId}
        total={j.total}
      />

      <PaymentsFundingSheet
        open={financementOuvert}
        onOpenChange={setFinancementOuvert}
        requete={{
          data: requeteFinancement.data,
          isLoading: requeteFinancement.isLoading,
          isError: requeteFinancement.isError,
          error: requeteFinancement.error,
          refetch: () => void requeteFinancement.refetch(),
        }}
        cloisonne={j.cloisonne}
        onChoisir={choisirOrganisme}
      />

      <PaymentCreateWizard open={createOpen} onClose={() => setCreateOpen(false)} />

      <PaymentConfirmDialog
        action={confirmAction}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirmAction}
        busy={busy}
      />

      <PaymentReceiptDialog
        url={recu.previewUrl}
        paymentId={recu.previewPaymentId}
        onClose={recu.handleClosePreview}
        onDownload={recu.handleDownloadFromPreview}
      />
    </div>
  )
}
