"use client"

import { useEffect, useRef, useState } from "react"
import { Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { apiFetchBlob } from "@/lib/api/client"
import { downloadBlob } from "@/lib/utils"

export function ReceiptDownload({ paymentId, accessToken, portal = "admin" }: {
  paymentId: number
  accessToken: string
  portal?: "admin" | "parent" | "student"
}) {
  const request = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => () => { request.current?.abort() }, [])
  async function download() {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError(false)
    try {
      const path = portal === "admin" ? `/payments/${paymentId}/receipt` : `/${portal}/search/receipt/pdf`
      const blob = await apiFetchBlob(path, {
        accessToken, signal: controller.signal,
        ...(portal === "admin" ? {} : { method: "POST", body: JSON.stringify({ id: paymentId }) }),
      })
      if (blob.type !== "application/pdf") throw new Error("Document PDF inattendu")
      if (!controller.signal.aborted) downloadBlob(blob, `recu-${paymentId}.pdf`)
    } catch {
      if (!controller.signal.aborted) setError(true)
    } finally {
      if (!controller.signal.aborted) setBusy(false)
      if (request.current === controller) request.current = null
    }
  }
  return (
    <div className="space-y-2">
      <Button className="min-h-11 w-full gap-2 sm:w-auto" disabled={busy} onClick={() => void download()}>
        <Download className="h-4 w-4" />
        {busy ? "Chargement…" : "Télécharger le reçu PDF"}
      </Button>
      {error && <p role="alert" className="text-sm text-destructive">Reçu indisponible ou accès retiré.</p>}
    </div>
  )
}
