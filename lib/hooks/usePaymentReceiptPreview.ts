"use client"

import { useCallback, useState } from "react"
import { toast } from "sonner"
import { paymentsApi } from "@/lib/api/payments"
import type { Payment } from "@/lib/contracts/payment"

/** L'aperçu d'un reçu : le téléchargement, l'ouverture du dialogue, la révocation. */
export function usePaymentReceiptPreview() {
  const [downloadingId, setDownloadingId] = useState<number | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewPaymentId, setPreviewPaymentId] = useState<number | null>(null)

  const handlePreviewReceipt = useCallback(async (payment: Payment) => {
    if (payment.method === "institutional_funding" && payment.status === "pending") {
      toast.info("Le reçu sera disponible après validation.")
      return
    }
    setDownloadingId(payment.id)
    try {
      const blob = await paymentsApi.downloadReceipt(payment.id)
      setPreviewUrl(URL.createObjectURL(blob))
      setPreviewPaymentId(payment.id)
    } catch (err) {
      toast.error("Erreur lors du chargement du reçu", {
        description: err instanceof Error ? err.message : "Erreur inconnue",
      })
    } finally {
      setDownloadingId(null)
    }
  }, [])

  const handleClosePreview = useCallback(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
    setPreviewPaymentId(null)
  }, [previewUrl])

  const handleDownloadFromPreview = useCallback(() => {
    if (previewUrl && previewPaymentId) {
      const a = document.createElement("a")
      a.href = previewUrl
      a.download = `recu-${previewPaymentId}.pdf`
      a.click()
    }
  }, [previewUrl, previewPaymentId])

  return {
    downloadingId,
    previewUrl,
    previewPaymentId,
    handlePreviewReceipt,
    handleClosePreview,
    handleDownloadFromPreview,
  }
}
