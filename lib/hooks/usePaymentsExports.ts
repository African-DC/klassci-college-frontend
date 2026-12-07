"use client"

import { useState } from "react"
import { toast } from "sonner"
import { paymentsApi } from "@/lib/api/payments"
import { openPdfPreview } from "@/lib/pdf/preview"
import { downloadBlob } from "@/lib/utils"
import type { PaymentListParams } from "@/lib/contracts/payment"

export type ExportEnCours = "pdf" | "xlsx" | "csv" | "preview" | "daily" | null

interface Options {
  /** Faux tant que le périmètre n'est pas complet : rien ne part vers le serveur. */
  pret: boolean
  /** Les critères exacts de l'écran : l'export ne doit jamais dire autre chose. */
  params: PaymentListParams
  /** Le jour du bordereau de caisse. */
  jourBordereau: string
}

/**
 * Les exports du journal. Ils sont produits par le serveur, aux mêmes filtres
 * que l'écran et sous le même cloisonnement : un caissier n'obtient jamais
 * dans un fichier ce que son tableau ne lui montre pas.
 */
export function usePaymentsExports({ pret, params, jourBordereau }: Options) {
  const [exporting, setExporting] = useState<ExportEnCours>(null)

  async function exporter(format: "pdf" | "xlsx" | "csv") {
    if (!pret) return
    setExporting(format)
    try {
      const blob = await paymentsApi.downloadJournal(params, format)
      const jour = new Date().toISOString().slice(0, 10)
      downloadBlob(blob, `journal-${format === "csv" ? "imputations" : "versements"}-${jour}.${format}`)
      toast.success(format === "csv" ? "Journal des imputations CSV téléchargé" : format === "pdf" ? "Journal PDF téléchargé" : "Journal Excel téléchargé")
    } catch (err) {
      toast.error("Export impossible", {
        description: err instanceof Error ? err.message : "Erreur inconnue",
      })
    } finally {
      setExporting(null)
    }
  }

  async function bordereau() {
    if (!pret) return
    setExporting("daily")
    try {
      const blob = await paymentsApi.downloadDailyCashBook(jourBordereau)
      downloadBlob(blob, `bordereau-${jourBordereau}.pdf`)
      toast.success("Bordereau comptable téléchargé")
    } catch (err) {
      toast.error("Bordereau indisponible", {
        description: err instanceof Error ? err.message : "Erreur inconnue",
      })
    } finally {
      setExporting(null)
    }
  }

  async function apercu() {
    if (!pret) return
    setExporting("preview")
    try {
      await openPdfPreview(() => paymentsApi.downloadJournal(params, "pdf"))
    } finally {
      setExporting(null)
    }
  }

  return { exporting, exporter, bordereau, apercu }
}
