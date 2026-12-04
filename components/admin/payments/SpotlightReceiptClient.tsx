"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSession } from "next-auth/react"
import { ArrowLeft, Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { usePermissions } from "@/lib/hooks/usePermissions"
import { useSpotlightPreview } from "@/lib/hooks/useSpotlightPreview"
import { apiFetchBlob } from "@/lib/api/client"
import { downloadBlob } from "@/lib/utils"

function ReceiptDownload({ paymentId, accessToken }: { paymentId: number; accessToken: string }) {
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
      const blob = await apiFetchBlob(`/payments/${paymentId}/receipt`, {
        accessToken, signal: controller.signal,
      })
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

export function SpotlightReceiptClient({ paymentId }: { paymentId: number }) {
  const { data: session, status } = useSession()
  const { permissions, isLoading, isFetching } = usePermissions()
  const ready = status === "authenticated" && !session?.error && !isLoading && !isFetching
  const preview = useSpotlightPreview({
    item: { type: "receipt", id: paymentId, label: "Reçu" },
    open: true, ready, permissions, tenantId: session?.tenantId, userId: session?.user.id,
    role: session?.user.role, accessToken: session?.accessToken,
  })
  const data = preview.enabled && !preview.isFetching && !preview.isError ? preview.data : undefined
  return (
    <div className="space-y-4">
      <Button variant="ghost" asChild className="min-h-11 gap-2">
        <Link href="/admin/payments"><ArrowLeft className="h-4 w-4" /> Retour au journal des versements</Link>
      </Button>
      <Card>
        <CardHeader><CardTitle>{data?.label ?? "Reçu de versement"}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {(!ready && (isLoading || isFetching || status === "loading")) || (preview.enabled && preview.isFetching) ? (
            <p role="status" className="text-sm text-muted-foreground">Vérification de l’accès…</p>
          ) : !data ? (
            <p role="status" className="text-sm text-muted-foreground">Reçu indisponible ou accès retiré.</p>
          ) : (
            <>
              <dl className="space-y-3 rounded-lg bg-muted/40 p-4">
                {data.fields.map(field => (
                  <div key={field.label}>
                    <dt className="text-xs text-muted-foreground">{field.label}</dt>
                    <dd className="break-words font-medium">{field.value}</dd>
                  </div>
                ))}
              </dl>
              {session?.accessToken && <ReceiptDownload key={JSON.stringify([session.tenantId, session.user.id, session.user.role, paymentId, permissions.includes("payments:read:all")])} paymentId={paymentId} accessToken={session.accessToken} />}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
